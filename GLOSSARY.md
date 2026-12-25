# Studio

The personal studio website and the things it holds.

## Language

### Photobooks

**Photobook**:
A designed sequence of pages holding photos and text, made to be read on screen and exportable as a PDF.
_Avoid_: Album, gallery, zine

**Shelf**:
The collection of all photobooks.
_Avoid_: Library, catalogue

**Page**:
A single side of a photobook.
_Avoid_: Slide

**Page shape**:
The width and height shared by every page in one photobook, either a common size or a custom one.
_Avoid_: Format, trim

**Spread**:
Two facing pages seen together.

**Draft**:
A photobook that visitors cannot see.

**Published**:
A photobook that visitors can see on the Shelf.
_Avoid_: Live, released

**Designer**:
The private tool where photobooks are laid out.
_Avoid_: Editor, admin, CMS

**Layout preset**:
A ready-made arrangement used as a starting point for a page or spread, free to change afterwards.
_Avoid_: Template

### The studio room

**Studio room**:
The home page: a room whose objects lead to the sections of the site. It exists as a 2D room and a 3D room.
_Avoid_: Landing page, hero

**Section**:
One of the six parts of the site: About, Projects, Journal, Photobooks, Music, Moving Images.
_Avoid_: Category, tab

**2D room**:
The studio room as one flat picture (a still) with a link on each object. Shown first while the 3D room loads, on devices that can't run the 3D room, and to visitors who switched 3D off.
_Avoid_: Photo room, fallback page

**3D room**:
The studio room as a styled scene built in code, which the visitor moves through.
_Avoid_: World, scene, experience

**Object**:
A thing in the studio room that stands for one or more sections, such as the notebook for Journal or the computer for About and Projects.
_Avoid_: Hotspot, item

**Stop**:
A place where the camera settles in front of an object. There are five stops for six sections, because the computer serves two.
_Avoid_: Station, waypoint

**Route**:
The one fixed path the camera travels through the 3D room, from the wide view past every stop. Scrolling moves along it; the visitor never steers.
_Avoid_: Path, tour, track

**Index rail**:
The list of section names on frosted glass down the left side of the 3D room, with a line that slides to the section in view. Choosing a name goes to that section's stop. On a phone it is a strip along the foot of the screen.
_Avoid_: Top bar (its old name), dock (that is the row of icons on the computer's desktop), nav bar, menu

**Room panel**:
The picture of the room at the side of every page, at that section's stop, with the page's title over it. On a computer that runs the 3D room it is a live view.
_Avoid_: Sidebar, hero

**Plain view**:
The home page without the room: an index of the six sections beside a room panel. A visitor can choose it, and the choice is remembered.
_Avoid_: Plain site (its old name), menu, lo-fi, text mode

**Room view**:
The site with its room: the 3D room, or the 2D room on a slower device. The other half of the "Room view / Plain view" choice.
_Avoid_: Studio mode, 3D mode

**Step in**:
The second, deliberate action at a stop, after arriving. For most sections it opens the section's full page. For the Journal, and later About and Projects, the content appears inside the 3D room, with a link to the full page.
_Avoid_: Enter, open, click through

**Capture**:
A 3D copy of a real room made from photos, as a Gaussian splat. The last resort if the coded 3D room can't be made to look good enough.
_Avoid_: Scan

**Still**:
A flat picture taken from the 3D room. It becomes the 2D room's picture so both rooms show the same place.
