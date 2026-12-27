import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Schema = Record<string, unknown>;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const document = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema.json'), 'utf8')) as { files: Record<string, Schema>; $defs: Record<string, Schema> };

function resolve(schema: Schema): Schema {
  const ref = schema.$ref;
  if (typeof ref === 'string' && ref.startsWith('#/$defs/')) {
    const target = document.$defs[ref.slice(8)];
    if (!target) throw new Error(`Unknown schema reference: ${ref}`);
    return target;
  }
  return schema;
}
function matches(value: Json, type: string): boolean {
  if (type === 'integer') return typeof value === 'number' && Number.isInteger(value);
  if (type === 'null') return value === null;
  if (type === 'array') return Array.isArray(value);
  if (type === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
  return typeof value === type;
}
function format(value: string, name: string): boolean {
  if (name === 'date-time') return !Number.isNaN(Date.parse(value)) && value.includes('T');
  if (name === 'uri') try { new URL(value); return true; } catch { return false; }
  return true;
}
export function validate(value: Json, input: Schema, at = '$'): string[] {
  const schema = resolve(input); const errors: string[] = []; const type = schema.type;
  if (typeof type === 'string' && !matches(value, type)) return [`${at}: expected ${type}`];
  if (Array.isArray(type) && !type.some((item) => typeof item === 'string' && matches(value, item))) return [`${at}: expected one of ${type.join(', ')}`];
  if (Array.isArray(schema.enum) && !schema.enum.some((item) => item === value)) errors.push(`${at}: invalid value`);
  if (typeof value === 'string') {
    if (typeof schema.pattern === 'string' && !(new RegExp(schema.pattern)).test(value)) errors.push(`${at}: does not match required pattern`);
    if (typeof schema.format === 'string' && !format(value, schema.format)) errors.push(`${at}: invalid ${schema.format}`);
  }
  if (Array.isArray(value) && schema.items && typeof schema.items === 'object') value.forEach((item, index) => errors.push(...validate(item, schema.items as Schema, `${at}[${index}]`)));
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const object = value as Record<string, Json>;
    for (const key of (schema.required as string[] | undefined) ?? []) if (!(key in object)) errors.push(`${at}.${key}: required`);
    const properties = schema.properties as Record<string, Schema> | undefined;
    if (properties) for (const [key, child] of Object.entries(properties)) if (key in object) errors.push(...validate(object[key], child, `${at}.${key}`));
  }
  return errors;
}
export function validateFile(file: string, schema: Schema): string[] {
  try { return validate(JSON.parse(fs.readFileSync(file, 'utf8')) as Json, schema, file); }
  catch (error) { return [`${file}: invalid or unreadable JSON (${error instanceof Error ? error.message : String(error)})`]; }
}
function main() {
  const dateFile = process.argv[2] ?? fs.readdirSync(DATA_DIR).filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort().at(-1);
  if (!dateFile) throw new Error('No dated digest file found in data/. Run npm run collect first.');
  const files: [string, Schema][] = [['deals.json', document.files['data/deals.json']], [dateFile, document.files['data/YYYY-MM-DD.json']], ['index.json', document.files['data/index.json']]];
  const errors = files.flatMap(([file, schema]) => validateFile(path.join(DATA_DIR, file), schema));
  if (errors.length) throw new Error(`Schema validation failed:\n${errors.join('\n')}`);
  console.log(`Schema validation passed: ${files.map(([file]) => `data/${file}`).join(', ')}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
