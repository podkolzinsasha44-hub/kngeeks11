import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const paths=execFileSync('git',['ls-files','src','scripts','tests'],{encoding:'utf8'}).trim().split('\n')
const lines=['# Source inventory','', 'Static index of named declarations and direct imports. Nested declarations included. Dynamic URLs, runtime calls and callback closures require separate inspection. Regenerate with node scripts/inventory.mjs.','']
for(const path of paths.filter(p=>/\.(tsx?|mjs)$/.test(p))){
 const src=fs.readFileSync(path,'utf8')
 const names=[...src.matchAll(/(?:^|\n)\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|class|type|interface|enum|const)\s+([a-zA-Z_$][\w$]*)/g)].map(m=>m[1])
 const deps=[...src.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g)].map(m=>m[1])
 lines.push('## ['+path+'](../'+path+')','', 'Imports — '+([...new Set(deps)].join(', ')||'—'),'', 'Symbols — '+([...new Set(names)].join(', ')||'—'),'')
}
fs.writeFileSync('docs/INVENTORY.md',lines.join('\n'))
