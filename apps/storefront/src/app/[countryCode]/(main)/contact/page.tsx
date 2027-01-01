import { ContactForm } from "@/feature/contact/ContactForm";
import { getStoreContent } from "@lib/data/store-content";
import { Clock, HelpCircle, Mail, Phone } from "lucide-react";
import Link from "next/link";

export default async function ContactUsPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const [{ countryCode }, { store_details }] = await Promise.all([
    params,
    getStoreContent(),
  ]);
  const { support_email, phone, opening_hours } = store_details;

  return (
    <div className="py-8">
      {/* Breadcrumb */}
      <div className="container-page border-b border-hairline-soft dark:border-border pb-4 mb-8 text-xs text-mute">
        <nav className="flex items-center gap-2">
          <Link
            href={`/${countryCode}`}
            className="hover:text-ink dark:hover:text-foreground transition-colors"
          >
            Home
          </Link>
          <span>/</span>
          <span className="text-ink dark:text-foreground font-semibold">
            Contact Us
          </span>
        </nav>
      </div>

      {/* Page Title & Subtitle */}
      <div className="container-page max-w-3xl text-center mb-12">
        <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight">
          Contact Us
        </h1>
        <p className="mt-3 text-sm text-mute leading-relaxed max-w-xl mx-auto">
          Please use the form below to get in touch.
          {phone && (
            <>
              {" "}
              You can also reach our customer support team directly at{" "}
              <span className="font-bold text-ink dark:text-foreground whitespace-nowrap">
                {phone}
              </span>
              .
            </>
          )}
        </p>
      </div>

      {/* Layout Grid */}
      <div className="container-page grid grid-cols-1 lg:grid-cols-[1fr_1.5fr] gap-12 lg:gap-16 pb-16">
        {/* Left Column: Support info */}
        <div className="space-y-6">
          <div className="bg-cloud/30 dark:bg-card border border-hairline-soft dark:border-border rounded-2xl p-6 md:p-8 space-y-6">
            <div>
              <h2 className="font-display text-2xl uppercase tracking-wide">
                Support Customer
              </h2>
              <p className="mt-2 text-xs text-mute leading-relaxed">
                Have a question or need assistance with your order? Our customer
                support agents are ready to assist you.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-hairline-soft dark:border-border">
              {/* Phone */}
              {phone && (
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-cloud dark:bg-muted rounded-full text-ink dark:text-foreground shrink-0">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-mute">
                      Customer Care
                    </h3>
                    <p className="text-sm font-medium mt-1">{phone}</p>
                  </div>
                </div>
              )}

              {/* Email */}
              <div className="flex items-start gap-4">
                <div className="p-2 bg-cloud dark:bg-muted rounded-full text-ink dark:text-foreground shrink-0">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-mute">
                    Email
                  </h3>
                  <p className="text-sm font-medium mt-1 break-all">
                    {support_email}
                  </p>
                </div>
              </div>

              {/* Hours */}
              {opening_hours && (
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-cloud dark:bg-muted rounded-full text-ink dark:text-foreground shrink-0">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-mute">
                      Opening Hours
                    </h3>
                    <p className="text-sm font-medium mt-1">{opening_hours}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Premium FAQ Tip block */}
          <div className="bg-ink dark:bg-card text-canvas dark:text-foreground border border-transparent dark:border-border rounded-2xl p-6 md:p-8 flex gap-4 items-start">
            <HelpCircle className="h-6 w-6 text-canvas dark:text-foreground shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider">
                Quick Response Time
              </h4>
              <p className="text-xs text-canvas/70 dark:text-muted-foreground mt-1 leading-relaxed">
                We typically reply to all email inquiries within 2 hours.
                {phone && " For immediate support, please give us a call."}
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Contact form */}
        <div className="bg-canvas dark:bg-card border border-hairline-soft dark:border-border rounded-2xl p-6 md:p-8">
          <ContactForm
            countryCode={countryCode}
            supportEmail={store_details.support_email}
          />
        </div>
      </div>
    </div>
  );
}
