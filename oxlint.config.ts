import { defineConfig } from 'oxlint';

export default defineConfig({
    plugins: ['typescript', 'unicorn', 'oxc', 'vue', 'import'],
    ignorePatterns: ['copyparty', 'src/components/ui'],
    options: {
        denyWarnings: true,
        typeAware: true,
    },
    categories: {
        perf: 'warn',
        correctness: 'error',
    },
    rules: {
        'no-unused-expressions': ['error', { allowTernary: true }],
        'import/consistent-type-specifier-style': 'warn',
        'no-await-in-loop': 'allow',
        'no-unused-vars': 'error',
        'typescript/no-unnecessary-boolean-literal-compare': 'error',
        'typescript/no-unnecessary-condition': ['error', { allowConstantLoopConditions: true }],
        'typescript/no-unnecessary-parameter-property-assignment': 'error',
        'typescript/no-unnecessary-qualifier': 'error',
        'typescript/no-unnecessary-template-expression': 'error',
        'typescript/no-unnecessary-type-arguments': 'error',
        'typescript/no-unnecessary-type-assertion': 'error',
        'typescript/no-unnecessary-type-constraint': 'error',
        'typescript/no-unnecessary-type-conversion': 'error',
        'typescript/no-unnecessary-type-parameters': 'error',
        'typescript/consistent-type-imports': 'warn',
        'typescript/consistent-type-exports': 'warn',
        'typescript/consistent-type-assertions': 'warn',
        'typescript/consistent-type-definitions': 'warn',
    },
    env: {
        builtin: true,
        browser: true,
        es2022: true,
    },
});
