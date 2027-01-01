import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Panel } from "@/components/Panel";
import { ScreenScroll } from "@/components/ScreenScroll";
import { SectionStatus } from "@/components/SectionStatus";
import { queryView } from "@/lib/query-state";
import { addressesQuery } from "../api/queries";
import { AddressForm } from "./AddressForm";
import { AddressLines } from "./AddressStep";

/** "Alamat saya", from the Akun tab: the same list and form as checkout. */
export function AddressBook({ userId }: { userId: string }) {
  const query = useQuery(addressesQuery(userId));
  const [adding, setAdding] = useState(false);
  const view = queryView(query);
  if (query.data === undefined) {
    return (
      <View className="flex-1 items-center justify-center">
        <SectionStatus
          view={view === "ready" ? "loading" : view}
          what="alamat"
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </View>
    );
  }
  const none = query.data.length === 0;
  const close = () => {
    setAdding(false);
  };
  return (
    <ScreenScroll>
      {query.data.map((address) => (
        <Panel key={address.id}>
          <View>
            <AddressLines address={address} />
          </View>
        </Panel>
      ))}
      {adding || none ? (
        <AddressForm
          userId={userId}
          first={none}
          onCreated={close}
          onCancel={none ? undefined : close}
        />
      ) : (
        <Button
          variant="outline"
          label="Tambah alamat baru"
          onPress={() => {
            setAdding(true);
          }}
        />
      )}
    </ScreenScroll>
  );
}
