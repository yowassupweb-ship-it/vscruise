import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Вокруг света — речные круизы",
    short_name: "Круизы",
    description: "Речные круизы на теплоходах: расписание, цены и бронирование. Туристическая фирма «Вокруг света».",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f4f2", // ds-allow-hardcode: манифест не читает CSS-переменные, значение = --bg
    theme_color: "#747474", // ds-allow-hardcode: = --chrome, цвет полосы браузера
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
