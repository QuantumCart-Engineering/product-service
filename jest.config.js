/** @type {import('jest').Config} */
module.exports = {
    preset: "ts-jest",

    testEnvironment: "node",

    roots: [
        "<rootDir>/src"
    ],

    testMatch: [
        "**/__tests__/**/*.test.ts"
    ],

    moduleFileExtensions: [
        "ts",
        "js",
        "json"
    ],

    transform: {
        "^.+\\.[tj]s$": "ts-jest"
    },
    transformIgnorePatterns: [
        "/node_modules/(?!(sanitize-html|htmlparser2|dom-serializer|domelementtype|domhandler|domutils|entities|parse-srcset|postcss|picocolors|nanoid|escape-string-regexp|is-plain-object|parse5|)/)"
    ],

    clearMocks: true,

    collectCoverageFrom: [
        "src/**/*.ts",
        "!src/**/*.d.ts",
        "!src/scripts/**"
    ]
};