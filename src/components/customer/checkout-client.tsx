"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface AddressOption {
  id: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  city: string;
  province: string;
  postal_code: string;
}

export function CheckoutClient({
  subtotalCentavos,
  shippingCentavos,
  requiresShipping,
  sellerCount,
  addresses: initialAddresses,
  paymentProviderLabel,
  paymentConfigured,
}: {
  subtotalCentavos: number;
  shippingCentavos: number;
  requiresShipping: boolean;
  sellerCount: number;
  addresses: AddressOption[];
  paymentProviderLabel: string;
  paymentConfigured: boolean;
}) {
  const router = useRouter();
  const [addresses, setAddresses] = React.useState(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = React.useState(
    initialAddresses[0]?.id ?? "",
  );
  const [showNewAddress, setShowNewAddress] = React.useState(
    requiresShipping && initialAddresses.length === 0,
  );
  const [recipientName, setRecipientName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [addressLine1, setAddressLine1] = React.useState("");
  const [city, setCity] = React.useState("");
  const [province, setProvince] = React.useState("");
  const [postalCode, setPostalCode] = React.useState("");
  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `chk_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_shipping_address",
        recipientName,
        phone,
        addressLine1,
        city,
        province,
        postalCode,
      }),
    });
    const json = (await res.json()) as {
      address?: AddressOption;
      error?: string;
    };
    setLoading(false);
    if (!res.ok || !json.address) {
      setError(json.error ?? "Unable to save shipping address.");
      return;
    }
    setAddresses((prev) => [json.address!, ...prev]);
    setSelectedAddressId(json.address.id);
    setShowNewAddress(false);
  }

  async function handleConfirmOrder() {
    setLoading(true);
    setError(null);

    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shippingAddressId: requiresShipping ? selectedAddressId || null : null,
        idempotencyKey,
      }),
    });
    const json = (await res.json()) as {
      orderId?: string;
      checkoutUrl?: string | null;
      error?: string;
    };
    setLoading(false);

    if (!res.ok || !json.orderId) {
      setError(json.error ?? "Checkout failed.");
      return;
    }

    if (json.checkoutUrl && json.checkoutUrl.startsWith("https://")) {
      window.location.href = json.checkoutUrl;
      return;
    }

    router.push(`/orders/${json.orderId}`);
    router.refresh();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        {!paymentConfigured ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--status-warning-bg)] p-4 text-xs text-[var(--status-warning)]">
            <strong>Payment Integration Notice ({paymentProviderLabel}):</strong>{" "}
            Live payment gateway credentials are not yet configured. Orders
            created here remain in <code>pending_payment</code> status until a
            verified signed webhook confirms settlement—unpaid digital files
            remain locked.
          </div>
        ) : null}

        {error ? (
          <div className="rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]">
            {error}
          </div>
        ) : null}

        {requiresShipping ? (
          <Card>
            <CardHeader>
              <CardTitle>Shipping Address (Physical Items)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {addresses.length > 0 ? (
                <div className="space-y-2">
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-sm"
                    >
                      <input
                        type="radio"
                        name="address"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                      />
                      <div>
                        <p className="font-medium">
                          {addr.recipient_name} &middot; {addr.phone}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {addr.address_line1}, {addr.city}, {addr.province}{" "}
                          {addr.postal_code}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              ) : null}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowNewAddress((prev) => !prev)}
              >
                {showNewAddress ? "Cancel New Address" : "+ Add Shipping Address"}
              </Button>

              {showNewAddress ? (
                <form onSubmit={handleSaveAddress} className="grid gap-3 sm:grid-cols-2">
                  <Input
                    required
                    placeholder="Recipient full name"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Mobile number (e.g. 0917...)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <Input
                    required
                    className="sm:col-span-2"
                    placeholder="Street / Building / Barangay"
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="City / Municipality"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Province / Metro Manila"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Postal Code"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                  <Button type="submit" disabled={loading}>
                    Save Address
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Digital Delivery</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-[var(--text-secondary)]">
              All resources in your cart are digital deliverables. No physical
              shipping address is required. Signed download links unlock in{" "}
              <strong>My Downloads</strong> as soon as payment verification
              succeeds.
            </CardContent>
          </Card>
        )}
      </div>

      <div className="lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle>Checkout Confirmation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">
                Learning Studios in Order
              </span>
              <span>{sellerCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span>{formatCurrency(subtotalCentavos)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Shipping</span>
              <span>{formatCurrency(shippingCentavos)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--border-default)] pt-3 text-base font-semibold">
              <span>Total Amount (PHP)</span>
              <span>{formatCurrency(subtotalCentavos + shippingCentavos)}</span>
            </div>
            <div className="flex items-center gap-2 pt-1 text-xs text-[var(--text-muted)]">
              <ShieldCheck className="h-4 w-4 text-[var(--brand-accent)]" />
              Server-validated pricing &amp; idempotent payment session
            </div>
            <Button
              size="lg"
              className="mt-3 w-full"
              disabled={loading || (requiresShipping && !selectedAddressId)}
              onClick={handleConfirmOrder}
            >
              {loading ? "Creating Order..." : "Confirm Order & Continue to Payment"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
