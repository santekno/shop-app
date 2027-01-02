import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createAddress } from "@goshop/shared";
import type { AddressCreate } from "@goshop/shared";

import { authApi } from "@/features/auth/session";
import { ANSWER_NOW } from "@/lib/mutation-options";
import { queryKeys } from "@/lib/query-keys";

/**
 * Adds an address. It settles only after the list has been fetched again
 * (onSuccess returns that promise), so the caller can select the new
 * address and find it in the list.
 */
export const useCreateAddress = (userId: string) => {
  const client = useQueryClient();
  return useMutation({
    ...ANSWER_NOW,
    mutationFn: (address: AddressCreate) => createAddress(authApi, address),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: queryKeys.account.addresses(userId),
      }),
  });
};
