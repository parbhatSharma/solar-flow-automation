export const subscriptionPackages = ['basic', 'intermediate', 'luxury'] as const;
export type SubscriptionPackage = typeof subscriptionPackages[number];
