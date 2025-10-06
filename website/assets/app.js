document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('architecture-btn');
  const output = document.getElementById('architecture-text');

  const architecture = [
    '1. El código estático se almacena en un bucket de Amazon S3 con hosting de sitio web activado.',
    '2. CloudFront toma el bucket como origen y distribuye el contenido con baja latencia.',
    '3. Route 53 dirige el dominio personalizado hacia la distribución de CloudFront mediante un registro alias.'
  ];

  button.addEventListener('click', () => {
    output.textContent = architecture.join(' ');
  });
});
