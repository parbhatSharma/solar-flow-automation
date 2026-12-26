export const revenueSeries = {
  '7 Days': [{ label: 'Mon', revenue: 2.8, quotes: 2.1 }, { label: 'Tue', revenue: 3.5, quotes: 2.6 }, { label: 'Wed', revenue: 2.9, quotes: 3.1 }, { label: 'Thu', revenue: 4.7, quotes: 3.4 }, { label: 'Fri', revenue: 4.1, quotes: 3.8 }, { label: 'Sat', revenue: 5.4, quotes: 4.1 }, { label: 'Sun', revenue: 6.2, quotes: 4.8 }],
  '30 Days': [{ label: 'Week 1', revenue: 12.4, quotes: 9.2 }, { label: 'Week 2', revenue: 16.1, quotes: 12.6 }, { label: 'Week 3', revenue: 14.8, quotes: 11.7 }, { label: 'Week 4', revenue: 22.4, quotes: 16.8 }],
  '3 Months': [{ label: 'Jul', revenue: 38.2, quotes: 29.4 }, { label: 'Aug', revenue: 46.1, quotes: 35.2 }, { label: 'Sep', revenue: 54.8, quotes: 41.6 }],
  '12 Months': [{ label: 'Nov', revenue: 24, quotes: 19 }, { label: 'Dec', revenue: 31, quotes: 23 }, { label: 'Jan', revenue: 36, quotes: 27 }, { label: 'Feb', revenue: 34, quotes: 26 }, { label: 'Mar', revenue: 42, quotes: 31 }, { label: 'Apr', revenue: 39, quotes: 33 }, { label: 'May', revenue: 48, quotes: 36 }, { label: 'Jun', revenue: 45, quotes: 34 }, { label: 'Jul', revenue: 51, quotes: 39 }, { label: 'Aug', revenue: 47, quotes: 40 }, { label: 'Sep', revenue: 62, quotes: 47 }, { label: 'Oct', revenue: 68, quotes: 52 }]
} as const;

// Dummy customer data has been removed - customers are now loaded from the database via API
export const pipeline = [{ label: 'New leads', value: 86, width: 100, color: 'mint' }, { label: 'Site surveys', value: 54, width: 78, color: 'sage' }, { label: 'Quotations', value: 38, width: 57, color: 'gold' }, { label: 'Negotiation', value: 22, width: 38, color: 'peach' }, { label: 'Won', value: 14, width: 24, color: 'green' }];
