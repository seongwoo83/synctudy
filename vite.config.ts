import optimizeLocales from "@react-aria/optimize-locales-plugin";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { workflow } from "workflow/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // React Aria에 포함된 30여 개 언어 중 한국어 문구만 번들에 넣는다.
    { ...optimizeLocales.vite({ locales: ["ko-KR"] }), enforce: "pre" },
    // server/의 API와 백그라운드 작업. 화면(SPA)과 함께 빌드되고 배포된다.
    nitro(),
    workflow(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // 거의 바뀌지 않는 라이브러리를 나눠, 앱을 다시 배포해도 브라우저 캐시를 그대로 쓰게 한다.
          groups: [
            {
              name: "vendor",
              test: /node_modules\/(react|react-dom|scheduler|react-router|@supabase\/(auth|postgrest)-js)\//,
            },
          ],
        },
      },
    },
  },
  nitro: { serverDir: "./server" },
  resolve: {
    // tsconfig.app.json의 paths(@/*)를 그대로 사용한다.
    tsconfigPaths: true,
  },
});
