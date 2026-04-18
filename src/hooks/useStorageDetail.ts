import { useMemo } from "react";
import { useStorages } from "@/hooks/useStorages";

export function useStorageDetail(storageId: string | undefined) {
  const storagesQuery = useStorages();

  const storage = useMemo(
    () => storagesQuery.data?.find((item) => item.id === storageId),
    [storagesQuery.data, storageId],
  );

  return {
    ...storagesQuery,
    storage,
    notFound: Boolean(storageId && storagesQuery.data && !storage),
  };
}
