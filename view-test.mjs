import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge'})
try{
const p=await b.newPage()
p.setDefaultTimeout(4500)
await p.goto('http://127.0.0.1:3478',{waitUntil:'networkidle'})
await p.fill('[name=login]','admin')
await p.fill('[name=pass]',fs.readFileSync('.local/admin.txt','utf8'))
await p.click('button');await p.waitForSelector('main')
const L=s=>p.locator(s)
for(const width of [1440,320,390,430,768]){
await p.setViewportSize({width,height:850})
async function nav(n){
if(width<=900)await L('.bar [aria-controls=modules]').click()
await L('nav button:not(.group)').filter({hasText:n}).click()
await p.getByRole('heading',{name:n,level:1,exact:true}).waitFor()
}
async function snap(n){
await p.waitForTimeout(160)
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n)

}
await nav('Zaposleni')
if(width===1440){
const th=L('.recordGrid th').filter({hasText:'Pozicija'})
for(const val of ['ascending','descending']){await th.locator('button').click();assert.equal(await th.getAttribute('aria-sort'),val)}
await L('[aria-label="Filter statusa"]').selectOption({index:1})
await L('.viewTools summary').click()
await L('.viewTools label').filter({hasText:'Pozicija'}).locator('input').uncheck()
assert.equal(await th.count(),0)
await L('.savedStatus button').first().click()
await nav('Projekti');await nav('Zaposleni')
await L('.viewTools summary').click()
await L('.savedStatus button').filter({hasText:'Primijeni'}).click()
assert.equal(await L('[aria-label="Filter statusa"]').evaluate(s=>s.selectedIndex),1)
}
for(let n of ['Zaposleni','Projekti']){
if(n==='Projekti')await nav(n)
await L('.recordGrid .person').first().click()
await L('.recordDetail .sections button').last().click()
await L('.recordDetail .sections button').first().click()
await snap(n)
}
await nav('Zadaci')
await p.getByRole('button',{name:'Kanban',exact:true}).click()
await L('.kanban .lane').first().waitFor();await snap('kanban')
await p.getByRole('button',{name:'Lista',exact:true}).click()
await L('.recordGrid').waitFor()
console.log(width,'OK')
}
}finally{await b.close()}
