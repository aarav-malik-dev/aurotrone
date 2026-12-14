# farm/workflows moved

The farm jobs do not run in this repository. `farm.js` dispatches them to the farm repo:

    export const FARM_REPO = 'nkh-farm-02/browser-farm';

with `POST /repos/nkh-farm-02/browser-farm/actions/workflows/<file>/dispatches`, using the `farmgh` token.
GitHub only reads workflows from `.github/workflows/`, so the copies that used to sit here could never run
from this repo. They now live in `.github/workflows/` (image.yml became farm-image.yml so the hub base image
workflow keeps its name), and the same files are the source for the farm repo. Keep one copy: edit here, then
copy to the farm repo's `.github/workflows/`.
