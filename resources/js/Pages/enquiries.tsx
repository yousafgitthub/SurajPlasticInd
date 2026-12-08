import { Head } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { StatusBadge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";

type EnquiryRow = {
  id: number;
  type: string;
  customerName: string;
  companyName: string | null;
  phone: string;
  email: string | null;
  productType: string | null;
  productRequirement: string | null;
  quantity: string | null;
  message: string | null;
  createdAt: string | null;
};

export default function EnquiriesPage({ enquiries }: { enquiries: EnquiryRow[] }) {
  return (
    <div>
      <Head title="Website Enquiries" />
      <PageHeader
        title="Website Enquiries"
        description="Quote and contact submissions from the public website. This is a review list, not a CRM."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Website Enquiries" },
        ]}
      />
      {enquiries.length === 0 ? (
        <p className="mt-4 text-sm text-brand-muted">No website enquiries have been submitted yet.</p>
      ) : (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Received</th>
                <th>Type</th>
                <th>Customer</th>
                <th>Contact</th>
                <th>Requirement</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((enquiry) => (
                <tr key={enquiry.id}>
                  <td className="whitespace-nowrap text-sm">{enquiry.createdAt || "—"}</td>
                  <td>
                    <StatusBadge
                      status={enquiry.type === "quote" ? "posted" : "pending"}
                      label={enquiry.type === "quote" ? "Quote" : "Contact"}
                    />
                  </td>
                  <td>
                    <div className="font-medium">{enquiry.customerName}</div>
                    {enquiry.companyName ? <div className="text-sm text-brand-muted">{enquiry.companyName}</div> : null}
                  </td>
                  <td className="text-sm">
                    <div>{enquiry.phone}</div>
                    {enquiry.email ? <div className="text-brand-muted">{enquiry.email}</div> : null}
                  </td>
                  <td className="max-w-xs text-sm">
                    {enquiry.productType ? <div>{enquiry.productType}</div> : null}
                    {enquiry.quantity ? <div className="text-brand-muted">{enquiry.quantity}</div> : null}
                    {enquiry.productRequirement ? (
                      <div className="text-brand-muted whitespace-pre-wrap">{enquiry.productRequirement}</div>
                    ) : null}
                    {!enquiry.productType && !enquiry.quantity && !enquiry.productRequirement ? "—" : null}
                  </td>
                  <td className="max-w-sm whitespace-pre-wrap text-sm">{enquiry.message || "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </div>
  );
}
