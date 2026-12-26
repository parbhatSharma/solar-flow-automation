import { BriefcaseBusiness, FileText, LayoutDashboard, LifeBuoy, Package, ReceiptText, Settings2, Sun, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
export type ModuleKey = 'dashboard' | 'leads' | 'customers' | 'quotations' | 'followups' | 'surveys' | 'projects' | 'inventory' | 'invoices' | 'payments' | 'reports' | 'products' | 'settings' | 'clients' | 'sizing' | 'rooftop';
export const sections: { label: string; items: { key: ModuleKey; label: string; icon: LucideIcon }[] }[] = [
  { label: 'Workspace', items: [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'quotations', label: 'Quotation', icon: FileText },
    { key: 'customers', label: 'Customers', icon: BriefcaseBusiness },
    { key: 'invoices', label: 'Invoices', icon: ReceiptText },
    { key: 'settings', label: 'Settings', icon: Settings2 }
  ] },
  { label: 'Solar Tools', items: [
    { key: 'sizing', label: 'Solar System Sizing', icon: Sun },
    // { key: 'rooftop', label: 'Rooftop Designer', icon: Layers },
    { key: 'products', label: 'Products', icon: Package }
  ] },
  { label: 'Administration', items: [
    { key: 'clients', label: 'Clients', icon: Users }
  ] }
];
export const pageIcons = { LifeBuoy };
