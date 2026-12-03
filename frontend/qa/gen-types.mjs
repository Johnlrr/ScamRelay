import openapiTS, { astToString } from 'openapi-typescript';
import { writeFile } from 'node:fs/promises';
const source = new URL(process.env.OPENAPI_URL || 'http://127.0.0.1:8001/openapi.json');
const ast = await openapiTS(source);
await writeFile(new URL('../src/api-schema.d.ts', import.meta.url), astToString(ast), 'utf8');
process.stdout.write('Đã sinh api-schema.d.ts từ OpenAPI của backend.\n');
