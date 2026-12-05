import { User } from 'firebase/auth';

const OWNER_ADMIN_EMAIL = 'benitodecillo37@gmail.com';

export function isOwnerAdmin(user: User | null | undefined): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === OWNER_ADMIN_EMAIL && Boolean(user.emailVerified);
}

export async function downloadFullAppSource(user: User): Promise<void> {
  if (!isOwnerAdmin(user)) {
    throw new Error('Unauthorized: owner account required.');
  }
  const idToken = await user.getIdToken();
  const res = await fetch('/api/admin/export-source', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Export failed (${res.status})`);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `compass-ai-source-${new Date().toISOString().slice(0, 10)}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
