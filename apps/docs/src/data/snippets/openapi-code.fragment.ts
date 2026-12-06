import { generateOpenApiDocument } from '@tupik/openapi';

const document = generateOpenApiDocument(app, {
  info: { title: 'Clinic API', version: '1.0.0' },
  securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
});
