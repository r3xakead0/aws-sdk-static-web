import * as path from 'path';
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';

export class StaticWebStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const hostedZoneDomainParam = new cdk.CfnParameter(this, 'HostedZoneDomainName', {
      type: 'String',
      description: 'Dominio de la zona hospedada en Route 53 (por ejemplo, ejemplo.com).',
    });

    const hostedZoneIdParam = new cdk.CfnParameter(this, 'HostedZoneId', {
      type: 'String',
      description: 'ID de la zona hospedada en Route 53 donde se creará el registro DNS.',
    });

    const siteSubdomainParam = new cdk.CfnParameter(this, 'SiteSubdomain', {
      type: 'String',
      default: 'www',
      description:
        'Subdominio a utilizar para la web (usa "@" para apuntar al dominio raíz y omitir el subdominio).',
      allowedPattern: '^(|[A-Za-z0-9-]+|@)$',
    });

    const isApexDomain = new cdk.CfnCondition(this, 'IsApexDomain', {
      expression: cdk.Fn.conditionEquals(siteSubdomainParam.valueAsString, '@'),
    });

    const hostedZone = route53.HostedZone.fromHostedZoneAttributes(this, 'HostedZone', {
      hostedZoneId: hostedZoneIdParam.valueAsString,
      zoneName: hostedZoneDomainParam.valueAsString,
    });

    const siteDomain = cdk.Token.asString(
      cdk.Fn.conditionIf(
        isApexDomain.logicalId,
        hostedZoneDomainParam.valueAsString,
        cdk.Fn.join('.', [siteSubdomainParam.valueAsString, hostedZoneDomainParam.valueAsString]),
      ),
    );

    const websiteBucket = new s3.Bucket(this, 'WebsiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      autoDeleteObjects: false,
    });

    const originAccessIdentity = new cloudfront.OriginAccessIdentity(this, 'WebsiteOAI');
    websiteBucket.grantRead(originAccessIdentity);

    const certificate = new acm.DnsValidatedCertificate(this, 'SiteCertificate', {
      domainName: siteDomain,
      hostedZone,
      region: 'us-east-1',
    });

    const distribution = new cloudfront.Distribution(this, 'WebsiteDistribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(websiteBucket, { originAccessIdentity }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      defaultRootObject: 'index.html',
      certificate,
      domainNames: [siteDomain],
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 404,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(1),
        },
      ],
    });

    new s3deploy.BucketDeployment(this, 'WebsiteDeployment', {
      sources: [s3deploy.Source.asset(path.join(__dirname, '..', 'website'))],
      destinationBucket: websiteBucket,
      distribution,
      distributionPaths: ['/*'],
    });

    const apexRecord = new route53.ARecord(this, 'ApexAliasRecord', {
      zone: hostedZone,
      target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
    });
    (apexRecord.node.defaultChild as route53.CfnRecordSet).cfnOptions.condition = isApexDomain;

    const notApexCondition = new cdk.CfnCondition(this, 'IsNotApexDomain', {
      expression: cdk.Fn.conditionNot(isApexDomain.expression!),
    });

    const subdomainRecord = new route53.ARecord(this, 'SubdomainAliasRecord', {
      zone: hostedZone,
      recordName: siteSubdomainParam.valueAsString,
      target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
    });
    (subdomainRecord.node.defaultChild as route53.CfnRecordSet).cfnOptions.condition = notApexCondition;

    new cdk.CfnOutput(this, 'BucketName', {
      value: websiteBucket.bucketName,
      exportName: 'StaticWebsiteBucketName',
    });

    new cdk.CfnOutput(this, 'DistributionDomainName', {
      value: distribution.distributionDomainName,
      exportName: 'StaticWebsiteDistributionDomain',
    });

    new cdk.CfnOutput(this, 'SiteDomainName', {
      value: siteDomain,
      exportName: 'StaticWebsiteCustomDomain',
    });
  }
}
