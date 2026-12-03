import tseslint from 'typescript-eslint'
export default [{ ignores:['dist/**','supabase/functions/submit/index.ts','playwright-report/**'] }, ...tseslint.configs.recommended]
