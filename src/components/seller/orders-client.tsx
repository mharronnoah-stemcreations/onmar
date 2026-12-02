"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

export interface SellerSuborderView {
  id: string;
  suborder_number: string;
  status: string;
  subtotal_centavos: number;
  shipping_centavos: number;
  commission_centavos: number;
  seller_net_centavos: number;
  carrier_name: string | null;
  tracking_number: string | null;
  created_at: string;
  items: Array<{
    id: string;
    product_title_snapshot: string;
    product_type_snapshot: string;
    quantity: number;
  }>;
}

export function SellerOrdersClient({
  suborders,
}: {
  suborders: SellerSuborderView[];
}) {
  const router = useRouter();
  const [carrierMap, setCarrierMap] = React.useState<Record<string, string>>({});
  const [trackingMap, setTrackingMap] = React.useState<Record<string, string>>({});
  const [statusMap, setStatusMap] = React.useState<Record<string, string>>({});
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  async function updateFulfillment(suborder: SellerSuborderView) {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/seller/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sellerOrderId: suborder.id,
        status: statusMap[suborder.id] ?? suborder.status,
        carrierName: carrierMap[suborder.id] ?? suborder.carrier_name ?? "",
        trackingNumber: trackingMap[suborder.id] ?? suborder.tracking_number ?? "",
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErr(json.error ?? "Unable to update suborder.");
      return;
    }
    setMsg(`Updated fulfillment for ${suborder.suborder_number}.`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {err ? (
        <p className="rounded bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
          {err}
        </p>
      ) : null}
      {msg ? (
        <p className="rounded bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
          {msg}
        </p>
      ) : null}

      {suborders.map((sub) => (
        <Card key={sub.id}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">{sub.suborder_number}</CardTitle>
                <p className="text-xs text-[var(--text-muted)]">
                  Created {formatDate(sub.created_at)} &middot; Net Earnings:{" "}
                  {formatCurrency(sub.seller_net_centavos)} (Commission:{" "}
                  {formatCurrency(sub.commission_centavos)})
                </p>
              </div>
              <Badge variant={sub.status === "completed" || sub.status === "delivered" ? "success" : "neutral"}>
                {sub.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
              {sub.items.map((item) => (
                <li key={item.id}>
                  {item.quantity}x {item.product_title_snapshot} (
                  {item.product_type_snapshot})
                </li>
              ))}
            </ul>

            {sub.status !== "pending_payment" && sub.status !== "cancelled" ? (
              <div className="grid gap-2 border-t border-[var(--border-default)] pt-3 sm:grid-cols-4">
                <Select
                  value={statusMap[sub.id] ?? sub.status}
                  onChange={(e) =>
                    setStatusMap((prev) => ({
                      ...prev,
                      [sub.id]: e.target.value,
                    }))
                  }
                >
                  <option value="awaiting_fulfillment">Awaiting Fulfillment</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                </Select>
                <Input
                  placeholder="Carrier (e.g., LBC, J&T)"
                  value={carrierMap[sub.id] ?? sub.carrier_name ?? ""}
                  onChange={(e) =>
                    setCarrierMap((prev) => ({
                      ...prev,
                      [sub.id]: e.target.value,
                    }))
                  }
                />
                <Input
                  placeholder="Tracking number"
                  value={trackingMap[sub.id] ?? sub.tracking_number ?? ""}
                  onChange={(e) =>
                    setTrackingMap((prev) => ({
                      ...prev,
                      [sub.id]: e.target.value,
                    }))
                  }
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => updateFulfillment(sub)}
                >
                  Save Fulfillment
                </Button>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Awaiting verified customer payment before fulfillment unlocks.
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
