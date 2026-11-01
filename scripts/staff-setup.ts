import { randomBytes, scryptSync } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
const [adminPassword, employeePassword] = process.argv.slice(2);
if (
  !adminPassword ||
  !employeePassword ||
  adminPassword.length < 12 ||
  employeePassword.length < 12 ||
  adminPassword === employeePassword
)
  throw new Error('Informe duas senhas diferentes, com pelo menos 12 caracteres.');
let contents = '';
try {
  contents = await readFile('.env.local', 'utf8');
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}
const hash = (password: string) => {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
};
const values = {
  STAFF_SESSION_SECRET: randomBytes(48).toString('hex'),
  STAFF_ADMIN_PASSWORD_HASH: hash(adminPassword),
  STAFF_EMPLOYEE_PASSWORD_HASH: hash(employeePassword),
};
for (const [key, value] of Object.entries(values)) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  contents = pattern.test(contents)
    ? contents.replace(pattern, line)
    : contents.trimEnd() + '\n' + line + '\n';
}
await writeFile('.env.local', contents, 'utf8');
console.log(
  'Acesso local configurado para admin e funcionario. Senhas não foram registradas. A troca invalida as sessões anteriores.',
);
