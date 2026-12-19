import fs from 'node:fs';
import path from 'node:path';

// Configuration
const ROOT = path.resolve('src');
const APPLY = process.argv.includes('--apply');

// Statistics
let repairedImports = 0;
let modifiedFiles = 0;
let unresolvedImports = 0;

// Recursively retrieve JavaScript files
const getFiles = (directory) => {
    return fs.readdirSync(directory, { withFileTypes: true })
        .flatMap(entry => {
            const fullPath = path.join(directory, entry.name);

            if (entry.isDirectory()) {
                return getFiles(fullPath);
            }

            return entry.isFile() && entry.name.endsWith('.js')
                ? [fullPath]
                : [];
        });
};

const files = getFiles(ROOT);

// Build file index
const fileIndex = new Map();

for (const file of files) {
    const name = path.basename(file).toLowerCase();

    if (!fileIndex.has(name)) {
        fileIndex.set(name, []);
    }

    fileIndex.get(name).push(file);
}

// Identify static relative imports
const IMPORT_PATTERN =
    /^([ \t]*import[ \t]+(?:[^'";]*?\bfrom\s*)?)(['"])(\.{1,2}\/[^'"\r\n]+\.js)\2/gm;

// Process JavaScript files
for (const file of files) {
    const originalContent = fs.readFileSync(file, 'utf8');

    const updatedContent = originalContent.replace(
        IMPORT_PATTERN,
        (match, prefix, quote, importPath) => {
            const currentPath = path.resolve(
                path.dirname(file),
                importPath
            );

            // Preserve valid imports
            if (
                fs.existsSync(currentPath) &&
                fs.statSync(currentPath).isFile()
            ) {
                return match;
            }

            const filename = path.basename(importPath).toLowerCase();
            const candidates = fileIndex.get(filename) ?? [];

            // Reject missing or ambiguous destinations
            if (candidates.length !== 1) {
                unresolvedImports++;

                console.log(
                    `[UNRESOLVED] ${path.relative(ROOT, file)}`
                );

                console.log(`    ${importPath}`);

                for (const candidate of candidates) {
                    console.log(`    Candidate: ${candidate}`);
                }

                return match;
            }

            // Calculate corrected relative path
            let newPath = path.relative(
                path.dirname(file),
                candidates[0]
            ).split(path.sep).join('/');

            if (!newPath.startsWith('.')) {
                newPath = `./${newPath}`;
            }

            repairedImports++;

            console.log(
                `[${APPLY ? 'FIXED' : 'PREVIEW'}] ${path.relative(ROOT, file)}`
            );

            console.log(`    OLD: ${importPath}`);
            console.log(`    NEW: ${newPath}`);

            return `${prefix}${quote}${newPath}${quote}`;
        }
    );

    if (originalContent !== updatedContent) {
        modifiedFiles++;

        if (APPLY) {
            fs.writeFileSync(file, updatedContent, 'utf8');
        }
    }
}

// Summary
console.log('\n========================================');
console.log('IMPORT REPAIR SUMMARY');
console.log('========================================');

console.table({
    mode: APPLY ? 'APPLY' : 'PREVIEW',
    analyzedFiles: files.length,
    modifiedFiles,
    repairedImports,
    unresolvedImports
});

if (!APPLY) {
    console.log('\nPreview completed. No files were modified.');
}

if (unresolvedImports > 0) {
    process.exitCode = 1;
}