# MV Design Studio

Desktop app for MV electrical design and calculation. The code is moving here from [LV Design Studio](https://github.com/Pdhruv15/LV-Design-Studio). The first app shell has the MV side screens, project open and save, and the file link with LV Design Studio. **Documents → Design report** saves the MV network design report as a black-and-white A4 PDF. The diagram screen is not in yet.

![Mockup of the MV Design Studio window and the LV demand review](docs/mockups/mv-app-shell.png)

*Design mockup with made-up figures, not a screenshot of the app.*

First copy: LV Design Studio commit `bb89bf53`, same file paths. Its history stays there.

```bash
npm ci
npm start
```

Checks: `npm run typecheck && npm run lint && npm test && npm run build`.

## Licence

Dual-licensed under the [MIT License](LICENSE-MIT) or the [Apache License 2.0](LICENSE-APACHE), at your option.

Unless you state otherwise, any contribution you submit for inclusion is dual-licensed as above, without any additional terms.
