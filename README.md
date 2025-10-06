# AWS Static Web con CDK

Proyecto de ejemplo que despliega una web estática en AWS utilizando Amazon S3 como repositorio de archivos, Amazon CloudFront como CDN y Amazon Route 53 para la resolución de DNS. El contenido del sitio explica los servicios involucrados y se sirve desde la carpeta [`website`](website).

## Requisitos previos

- Node.js 18+ y npm.
- AWS CLI configurado con credenciales que tengan permisos para S3, CloudFront, Route 53 y ACM.
- AWS CDK v2 (`npm install -g aws-cdk`), o ejecutar los comandos utilizando `npx`.
- Una zona hospedada pública existente en Route 53 para el dominio que utilizará el sitio.

## Estructura del proyecto

- `website/`: archivos HTML, CSS y JS del sitio informativo.
- `bin/` y `lib/`: definición de la aplicación de AWS CDK en TypeScript.
- `cdk.json`, `tsconfig.json`, `package.json`: configuración de compilación y comandos.

## Instalación de dependencias

```bash
npm install
```

## Flujo de despliegue

1. Compila el proyecto (opcional, CDK ejecuta TypeScript mediante `ts-node`):
   ```bash
   npm run build
   ```
2. (Una sola vez por cuenta/región) Inicializa los recursos base del CDK en la región de despliegue:
   ```bash
   npx cdk bootstrap aws://<ACCOUNT_ID>/<REGION>
   ```
3. Despliega la infraestructura. Debes proporcionar los parámetros requeridos:
   - `HostedZoneDomainName`: dominio raíz de la zona en Route 53 (ej. `ejemplo.com`).
   - `HostedZoneId`: ID de la zona hospedada.
   - `SiteSubdomain`: subdominio que apuntará al sitio. Utiliza `@` para apuntar al dominio raíz o una cadena (como `www`, `blog`, etc.).

   Ejemplo de despliegue en la región `us-east-1` para el subdominio `www`:
   ```bash
   npx cdk deploy \
     --parameters HostedZoneDomainName=ejemplo.com \
     --parameters HostedZoneId=Z123456789ABCDEFG \
     --parameters SiteSubdomain=www
   ```

   Si deseas usar el dominio raíz, define `SiteSubdomain=@`.

## ¿Qué crea el CDK?

- **Amazon S3**: bucket privado con versionado habilitado que almacena los archivos estáticos.
- **AWS CloudFront**: distribución que sirve el contenido del bucket utilizando un Origin Access Identity y un certificado TLS validado por DNS en `us-east-1`.
- **Amazon Route 53**: registro alias A que apunta el subdominio (o el dominio raíz) a la distribución de CloudFront.
- **AWS Certificate Manager**: certificado TLS validado automáticamente mediante DNS en la zona indicada.
- **AWS S3 Deployment**: carga los archivos de `website/` al bucket e invalida la caché de CloudFront tras cada despliegue.

## Limpieza

Para eliminar los recursos, ejecuta:

```bash
npx cdk destroy \
  --parameters HostedZoneDomainName=ejemplo.com \
  --parameters HostedZoneId=Z123456789ABCDEFG \
  --parameters SiteSubdomain=www
```

> ⚠️ El bucket de S3 se configura con `RemovalPolicy.RETAIN` para evitar pérdidas accidentales de datos. Tras destruir el stack, deberás eliminar el bucket manualmente si ya no lo necesitas.

## Personalización

- Modifica los archivos en `website/` para actualizar el contenido o el estilo del sitio.
- Ajusta las propiedades del bucket, distribución de CloudFront o certificados en `lib/static-web-stack.ts` según tus necesidades (por ejemplo, habilitar logging o definir comportamientos adicionales).
