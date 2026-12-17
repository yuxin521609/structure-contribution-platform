import { defineStore } from "pinia";

export const useAppStore = defineStore("app", {
  state: () => ({
    appName: "结构贡献分析",
    apiHealthy: false,
  }),
});
