import {test, expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';

const output = 'test-results/screenshots';
const api = 'http://127.0.0.1:8000/api';
const adminEmail = 'organizer@example.test';
const password = 'test-password-123';
const localDate = date => new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
async function screenshot(page,name) {
  await mkdir(output,{recursive:true});
  await page.screenshot({path:join(output,name+'.png'),fullPage:true,animations:'disabled'});
}

test('real browser: registration, filters, ticket lifecycle, organiser CRUD and mobile layout',async({page,request})=>{
  const admin = await request.post(api+'/auth/login',{data:{email:adminEmail,password}});
  expect(admin.ok()).toBeTruthy();
  const {access_token} = await admin.json();
  const headers={Authorization:'Bearer '+access_token};
  const events=[
    ['G-101','The Sound of Sunday','Delhi','concert',149900,84],
    ['G-102','Design Forward','Chandigarh','conference',249900,120],
    ['G-103','City Run Club','Chandigarh','sports',49900,36],
    ['G-104','A Night at the Theatre','Mumbai','theatre',89900,0],
    ['G-105','Make Something Together','Bengaluru','workshop',119900,24],
    ['G-106','Indie After Hours','Pune','concert',79900,65],
  ];
  for(const [index,[code,name,venue,category,price_cents,available]] of events.entries()){
    const r=await request.post(api+'/events',{headers,data:{code,name,venue,category,price_cents,available,starts_at:new Date(Date.now()+(10+index*3)*86400000).toISOString()}});
    expect(r.status()).toBe(201);
  }
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
  await screenshot(page,'login');
  await page.getByRole('button',{name:'Create an account'}).click();
  await page.getByLabel('Email address').fill('visitor@example.test');
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Create account →'}).click();
  await expect(page.getByRole('heading',{name:'Upcoming events'})).toBeVisible();
  await expect(page.getByText('6 events',{exact:true})).toBeVisible();
  const soldOut=page.locator('article').filter({hasText:'A Night at the Theatre'});
  await expect(soldOut.getByRole('button',{name:'Book ticket'})).toBeDisabled();
  await screenshot(page,'discover');

  await page.getByLabel('Event name').fill('Design Forward');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await expect(page.getByText('1 events',{exact:true})).toBeVisible();
  const card=page.locator('article').filter({hasText:'Design Forward'});
  await expect(card).toBeVisible();
  await card.getByRole('button',{name:'Book ticket'}).click();
  await page.getByLabel('Number of tickets').fill('2');
  await screenshot(page,'booking');
  await page.getByRole('button',{name:'Confirm booking'}).click();
  await expect(page.getByRole('status').filter({hasText:'Booking confirmed'})).toBeVisible();
  await expect(card.getByText('118 seats left')).toBeVisible();
  await page.getByRole('button',{name:'My bookings'}).click();
  await expect(page.getByText('confirmed',{exact:true})).toBeVisible();
  await screenshot(page,'bookings');
  await page.getByRole('button',{name:'Cancel booking',exact:true}).click();
  await page.getByRole('button',{name:'Confirm cancellation'}).click();
  await expect(page.getByText('cancelled',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Cancel booking',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Discover',exact:true}).click();
  await expect(page.locator('article').filter({hasText:'Design Forward'}).getByText('120 seats left')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('heading',{name:'Upcoming events'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  await screenshot(page,'mobile');
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'Sign out'}).click();

  await page.getByLabel('Email address').fill(adminEmail);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Sign in →'}).click();
  await page.getByRole('button',{name:'Admin',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Manage events.'})).toBeVisible();
  await screenshot(page,'admin');
  await page.getByRole('button',{name:'Create event'}).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Event code').fill('E2E-NEW');
  await dialog.getByLabel('Event name').fill('Browser test event');
  await dialog.getByLabel('Venue').fill('Test venue');
  await page.getByLabel('Date and time (local)').fill(localDate(new Date(Date.now()+7*86400000)));
  await page.getByLabel('Ticket price (₹)').fill('250');
  await page.getByLabel('Seats available').fill('10');
  await page.getByRole('button',{name:'Save event'}).click();
  const created=page.locator('article').filter({hasText:'Browser test event'});
  await expect(created).toBeVisible();
  await created.getByRole('button',{name:'Edit',exact:true}).click();
  await page.getByRole('dialog').getByLabel('Event name').fill('Updated browser event');
  await page.getByRole('button',{name:'Save event'}).click();
  const updated=page.locator('article').filter({hasText:'Updated browser event'});
  await expect(updated).toBeVisible();
  await updated.getByRole('button',{name:'Add seats',exact:true}).click();
  await page.getByLabel('Additional seats').fill('5');
  await page.getByRole('dialog').getByRole('button',{name:'Add seats',exact:true}).click();
  await expect(updated.getByText('15 seats left')).toBeVisible();
  await updated.getByRole('button',{name:'Delete',exact:true}).click();
  await page.getByRole('button',{name:'Delete event',exact:true}).click();
  await expect(updated).toHaveCount(0);
});
