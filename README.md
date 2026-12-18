# LoanSphere

LoanSphere is a responsive lending-workflow prototype built with React and Vite.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`.

## Prototype behavior

- Demo sign-in lets you choose borrower or lender; use the profile menu to switch roles.
- Applications, decisions, activity, and uploaded files are stored in the browser's local storage.
- Uploaded documents are limited to 1 MB. Their raw-file SHA-256 is encoded as a local CID preview; documents are not uploaded or pinned to IPFS.
- The risk estimate, lender workflow, disbursement, and repayments are simulations. There is no deployed smart contract, credit-bureau lookup, real ML model, lender network, or money transfer.
- New event-history entries use a browser SHA-256 hash chain for an integrity demonstration. This local log is not a blockchain.
