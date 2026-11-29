// prettier.config.cjs
module.exports = {
    plugins: [import("prettier-plugin-tailwindcss")],
    endOfLine: "auto",
    overrides: [
      {
        files: "src/pages/tv/painel.page.tsx",
        options: {
          tabWidth: 4,
          printWidth: 120,
        },
      },
    ],
};
