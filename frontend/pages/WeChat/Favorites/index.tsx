import { useEffect, memo } from "react";
import { FavoriteList } from "../components/FavoriteList";
import { useFavoriteStore } from "../../../stores";

export const WeChatFavorites = memo(() => {
  const { fetchFavorites } = useFavoriteStore();

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  return (
    <div
      style={{
        height: "100vh",
        background: "#ffffff",
        overflow: "hidden",
      }}
    >
      <FavoriteList />
    </div>
  );
});
