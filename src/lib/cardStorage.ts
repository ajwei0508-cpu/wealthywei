import { Transaction, CategoryRule } from "@/types/cardExpense";
import { emailToSafeFolder } from "@/lib/serverSecurity";
import {
  readDirectorEncryptedJson,
  writeDirectorEncryptedJson,
} from "@/lib/privateJsonStore";

export interface CardApiSettings {
  codefClientId?: string;
  codefClientSecret?: string;
  codefPublicKey?: string;
  lastSyncTime?: number;
  connectedCards?: Array<{
    companyName: string;
    cardCode: string;
    authType: "cert" | "simple" | "idpw";
    lastSyncDate?: string;
  }>;
}

function getClinicCardPath(clinicEmail: string, name: "transactions" | "rules" | "settings") {
  const folder = emailToSafeFolder(clinicEmail);
  return `cards/${folder}/${name}.json`;
}

// Load tenant-isolated transactions from Supabase Private Storage
export async function getServerTransactions(clinicEmail: string): Promise<Transaction[]> {
  const storagePath = getClinicCardPath(clinicEmail, "transactions");
  const data = await readDirectorEncryptedJson<Transaction[]>(clinicEmail, storagePath, []);
  return Array.isArray(data) ? data : [];
}

// Overwrite tenant-isolated transactions
export async function saveServerTransactions(
  clinicEmail: string,
  txs: Transaction[]
): Promise<boolean> {
  try {
    const storagePath = getClinicCardPath(clinicEmail, "transactions");
    await writeDirectorEncryptedJson(clinicEmail, storagePath, txs);
    return true;
  } catch (e) {
    console.error("Error writing clinic transactions:", e);
    return false;
  }
}

// Append new transactions with duplicate check
export async function appendServerTransactions(
  clinicEmail: string,
  newTxs: Transaction[]
): Promise<{ added: Transaction[]; totalCount: number }> {
  const current = await getServerTransactions(clinicEmail);
  const existingSet = new Set(current.map((c) => `${c.date}_${c.merchant}_${c.amount}`));

  const added: Transaction[] = [];
  for (const tx of newTxs) {
    const key = `${tx.date}_${tx.merchant}_${tx.amount}`;
    if (!existingSet.has(key)) {
      existingSet.add(key);
      added.push(tx);
    }
  }

  if (added.length > 0) {
    const updated = [...added, ...current];
    await saveServerTransactions(clinicEmail, updated);
    return { added, totalCount: updated.length };
  }

  return { added: [], totalCount: current.length };
}

// Delete single or multiple transactions
export async function deleteServerTransactions(
  clinicEmail: string,
  ids: string[]
): Promise<boolean> {
  const current = await getServerTransactions(clinicEmail);
  const idSet = new Set(ids);
  const filtered = current.filter((t) => !idSet.has(t.id));
  return saveServerTransactions(clinicEmail, filtered);
}

// Rules storage
export async function getServerRules(clinicEmail: string): Promise<CategoryRule[]> {
  const storagePath = getClinicCardPath(clinicEmail, "rules");
  const data = await readDirectorEncryptedJson<CategoryRule[]>(clinicEmail, storagePath, []);
  return Array.isArray(data) ? data : [];
}

export async function saveServerRules(
  clinicEmail: string,
  rules: CategoryRule[]
): Promise<boolean> {
  try {
    const storagePath = getClinicCardPath(clinicEmail, "rules");
    await writeDirectorEncryptedJson(clinicEmail, storagePath, rules);
    return true;
  } catch {
    return false;
  }
}

export async function getServerCardSettings(clinicEmail: string): Promise<CardApiSettings> {
  const storagePath = getClinicCardPath(clinicEmail, "settings");
  const data = await readDirectorEncryptedJson<CardApiSettings>(clinicEmail, storagePath, {});
  return data || {};
}

export async function saveServerCardSettings(
  clinicEmail: string,
  settings: CardApiSettings
): Promise<boolean> {
  try {
    const storagePath = getClinicCardPath(clinicEmail, "settings");
    await writeDirectorEncryptedJson(clinicEmail, storagePath, settings);
    return true;
  } catch {
    return false;
  }
}
