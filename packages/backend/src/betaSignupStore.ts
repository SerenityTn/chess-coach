import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface BetaSignupLead {
  email: string;
  createdAt: string;
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const storageDir = path.resolve(currentDir, '../data');
const storageFile = path.join(storageDir, 'beta-signups.json');
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isLead = (value: unknown): value is BetaSignupLead =>
  isObject(value) &&
  typeof value.email === 'string' &&
  typeof value.createdAt === 'string';

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const isValidEmail = (email: string): boolean => emailPattern.test(normalizeEmail(email));

const loadLeads = async (): Promise<BetaSignupLead[]> => {
  try {
    const raw = await readFile(storageFile, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('Invalid signup storage format');
    }
    return parsed.filter(isLead);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
};

const saveLeads = async (leads: BetaSignupLead[]): Promise<void> => {
  await mkdir(storageDir, { recursive: true });
  await writeFile(storageFile, `${JSON.stringify(leads, null, 2)}\n`, 'utf8');
};

export const listBetaSignups = async (): Promise<BetaSignupLead[]> => loadLeads();

export const addBetaSignup = async (
  email: string,
): Promise<{ status: 'created'; lead: BetaSignupLead } | { status: 'duplicate' }> => {
  const normalizedEmail = normalizeEmail(email);
  const leads = await loadLeads();
  const isDuplicate = leads.some((lead) => lead.email === normalizedEmail);

  if (isDuplicate) {
    return { status: 'duplicate' };
  }

  const lead: BetaSignupLead = {
    email: normalizedEmail,
    createdAt: new Date().toISOString(),
  };

  leads.push(lead);
  await saveLeads(leads);
  return { status: 'created', lead };
};
