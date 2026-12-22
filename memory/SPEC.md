# Rahul Engineering Works fitting calculator

The calculator runs in the browser. Choose Tee (three ports), Elbow or Adapter (two ports). Port 1 and Port 2 retain their specifications when changing shapes. Returning to Tee restores Port 3 to the default 1/2 BSP Male.

Thread OD, pitch and sealing selections live in `frontend/src/lib/threadCatalog.ts`. Estimating allowances, hex stock sizes and the default steel density live in `frontend/src/lib/shopRules.ts`. The fitted block or hex, individual ports, drawing and finished-weight estimate share the geometry in `frontend/src/lib/fitting.ts`.

Quantity scales the finished weight; total cost is total kg times the entered rate. Dimensions can be displayed in mm or inches. The finished and drill-prep views support PNG export and sharing. The head library retains measured profiles and supports JSON backup and restore under the existing localStorage key. Legacy body records can round-trip through backup without affecting the calculation.
