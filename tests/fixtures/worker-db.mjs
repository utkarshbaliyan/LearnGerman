// Node has no Cloudflare binding. Stub just the account deletion lookup.
export const env = {
  DB: {
    prepare(sql) {
      if (!sql.includes('FROM account_deletions')) throw new Error('Unexpected test query');
      return { bind: () => ({ first: async () => null }) };
    },
  },
};

export function resolve(specifier, context, nextResolve) {
  if (specifier === 'cloudflare:workers') return { url: import.meta.url, shortCircuit: true };
  return nextResolve(specifier, context);
}
