import { defineConfig } from "prisma/config";
import { getDatabaseUrl } from "./src/config/envLoader";

export default defineConfig({
    datasource: {
        url: getDatabaseUrl(),
    },
});
