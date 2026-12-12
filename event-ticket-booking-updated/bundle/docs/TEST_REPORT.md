# Test report

Generated on 2026-12-12 with `npm run coverage` in each package (output is verbatim, timings removed).
Also clean: `tsc` typecheck in both packages, `oxlint` (0 errors), `vite build`.

## Backend (Vitest + Supertest)
```
 ✓ tests/bookings.test.ts (30 tests) 957ms
 ✓ tests/events.test.ts (28 tests) 697ms
 ✓ tests/searchExtras.test.ts (9 tests) 310ms
 ✓ tests/stats.test.ts (4 tests) 210ms
 ✓ tests/auth.test.ts (11 tests) 146ms
 ✓ tests/bootstrap.test.ts (2 tests) 94ms
 ✓ tests/db.test.ts (4 tests) 7ms
 ✓ tests/config.test.ts (5 tests) 6ms
 Test Files  8 passed (8)
      Tests  93 passed (93)
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   96.72 |     87.5 |   94.52 |    97.7 |                   
 app.ts            |   88.88 |    52.63 |   88.88 |   88.88 | 17,54-56          
 auth.ts           |   97.77 |    82.14 |     100 |     100 | 13-21,28-36,49    
 bookingService.ts |   97.61 |    95.65 |     100 |     100 | 48                
 bootstrap.ts      |    92.3 |      100 |   66.66 |     100 |                   
 config.ts         |     100 |      100 |     100 |     100 |                   
 db.ts             |      95 |      100 |      80 |   93.33 | 57                
 errors.ts         |     100 |      100 |     100 |     100 |                   
 eventService.ts   |     100 |    91.17 |     100 |     100 | 31,38,86-88,90    
 statsService.ts   |     100 |      100 |     100 |     100 |                   
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend (Vitest + Testing Library + jsdom)
```
 ✓ tests/EventsPage.test.tsx (10 tests) 3550ms
   ✓ EventsPage (10)
     ✓ lists upcoming events with their price and seats 323ms
     ✓ sends the chosen sort order to the API 564ms
     ✓ sends text filters to the API after typing 573ms
     ✓ booking dialog (4)
       ✓ updates the total as the number of tickets changes and books that many 343ms
       ✓ will not go above the seats available 304ms
       ✓ shows the server error inside the dialog when booking fails 317ms
 ✓ tests/AuthPage.test.tsx (4 tests) 586ms
 ✓ tests/AdminPage.test.tsx (6 tests) 619ms
 ✓ tests/App.test.tsx (6 tests) 283ms
 ✓ tests/BookingsPage.test.tsx (6 tests) 277ms
 ✓ tests/lib.test.ts (19 tests) 16ms
 ✓ tests/api.test.ts (9 tests) 10ms
 Test Files  7 passed (7)
      Tests  60 passed (60)
Environment  jsdom was created 7 times · 3.46s total, 32% of tracked time
             learn more: https://vitest.dev/guide/improving-performance#test-environments
-------------------|---------|----------|---------|---------|-----------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s     
-------------------|---------|----------|---------|---------|-----------------------
All files          |   86.48 |     85.9 |   78.57 |   88.67 |                       
 src               |    82.6 |    95.45 |   68.62 |   86.07 |                       
  App.tsx          |   69.04 |    88.88 |   52.94 |      84 | 17-19,63              
  api.ts           |   82.92 |      100 |    61.9 |   77.41 | 44,46-47,49-50,52,55  
  index.css        |       0 |        0 |       0 |       0 |                       
  lib.ts           |     100 |      100 |     100 |     100 |                       
 src/components    |   88.95 |    81.98 |   85.33 |   90.22 |                       
  AdminPage.tsx    |      80 |       72 |   77.77 |   84.44 | 18,26,59,62,73,92,125 
  AuthPage.tsx     |     100 |    95.45 |     100 |     100 | 54                    
  BookingsPage.tsx |    92.3 |       84 |     100 |   94.73 | 23                    
  EventsPage.tsx   |   92.59 |     87.5 |    82.6 |      90 | 30,42,47,113          
  ui.tsx           |   94.11 |     62.5 |      90 |   93.33 | 38                    
-------------------|---------|----------|---------|---------|-----------------------
```
