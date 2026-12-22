export type BusinessDetails = {
  business_name: string;
  legal_name: string | null;
  phone: string | null;
  email: string | null;
  tax_number: string | null;
  vat_registered: boolean;
  street: string | null;
  city: string | null;
  invoice_footer: string | null;
  complete: boolean;
};
