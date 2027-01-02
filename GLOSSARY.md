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
The home page: a room whose objects lead to the sections of the site.
_Avoid_: Landing page, hero

**Section**:
One of the seven parts of the site: About, Projects, Journal, Photobooks, Music, Photo Gallery, Moving Images.
_Avoid_: Category, tab

**3D room**:
The studio room as a styled scene built in code, which the visitor moves through.
_Avoid_: World, scene, experience

**Object**:
A thing in the studio room that stands for one or more sections, such as the notebook for Journal or the computer for About and Projects.
_Avoid_: Hotspot, item

**Stop**:
A place where the camera settles in front of an object. There are six stops for seven sections, because the computer serves two.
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

**Pages view**:
The home page without the room: one long page in chapters, a moving picture of the room and then all seven sections, each with a large title, a list and a window that shows the entry pointed at. A visitor can choose it, and the choice is remembered. Devices that can't run the 3D room get it too.
_Avoid_: Plain view, plain site (its old names), menu, lo-fi, text mode

**Room view**:
The site with its 3D room. The other half of the "Room view / Pages view" choice.
_Avoid_: Studio mode, 3D mode

**Step in**:
The second, deliberate action at a stop, after arriving. For most sections it opens the section's full page. For the Journal, and later About and Projects, the content appears inside the 3D room, with a link to the full page.
_Avoid_: Enter, open, click through

**Capture**:
A 3D copy of a real room made from photos, as a Gaussian splat. The last resort if the coded 3D room can't be made to look good enough.
_Avoid_: Scan

**Still**:
A flat picture taken from the 3D room. The pages' room panels and the Pages view show stills.

### The gallery wall

**Photo Gallery**:
The section that shows single photographs, one to a frame, on the gallery wall. It has its own name on the index rail and its own page, `/photos`, where the photos are looked through one at a time, each whole, with a small preview of all of them.
_Avoid_: Photos or Gallery (as the section's name), portfolio

**Gallery wall**:
The right wall of the 3D room, hung with framed photographs. It is the object for the Photo Gallery and has its own stop between the turntable and the projector.
_Avoid_: Photo wall, exhibition

**Frame**:
One hung picture on the gallery wall: upright, wide or square, with or without a mat, in a chosen frame colour. Its place and size on the wall are set in the Designer.
_Avoid_: Slot, tile

**Mat**:
The border of card between a photo and its frame. A frame may have one or not, in a chosen colour.
_Avoid_: Mount, passe-partout

**Label**:
The words that go with one photo: title, caption, place and year. They show only while the visitor looks at that one frame.
_Avoid_: Caption card, tooltip

### Music

**Heard**:
The listening log: the record of music Vishesh has listened to and rated, whether owned or not. It is a project of its own at `/heard`, reached from Music.
_Avoid_: Catalogue, library, collection (those suggest music that is owned), reviews

**Release**:
One entry in Heard: an album, an EP, a single or a compilation. It has one or more genres.
_Avoid_: Record (that is one of Vishesh's own recordings in Now Playing), item

**Rating**:
A release's score from 0.0 to 10.0, with one decimal place. A release has one current rating, and a new one replaces the old.
_Avoid_: Score, stars

**Heart**:
A mark, separate from the rating, for a release that is loved.
_Avoid_: Like, favourite

**Top list**:
A year's best releases, chosen and ordered by hand. Each year has two: albums with EPs, and singles. It is a draft, seen only in the Designer, until it is published.
_Avoid_: Chart, ranking, best-of

**Row view**, **Depth view**:
Heard's two 3D views on a wide window. In the Row the covers stand side by side; in Depth they stand one behind another. The List is the third view, and the only one on a phone. Changing view flies the covers from one to the next.
_Avoid_: Carousel, gallery, tunnel

**Name plate**:
What stands in for a cover that is missing or does not come: the release's title and artist on its two colours.
_Avoid_: Placeholder, fallback

### The Designer's tools

**Waiting to go live**:
The Designer's list of everything visitors do not see yet, each line marked with the step it needs next: Needs Publish, Needs Upload (the files have not gone to Cloudflare) or Needs a push (the site changes once the code is pushed and merged).
_Avoid_: Pending, queue, staging

**Jump box**:
The Command-K dialog that finds anything the Designer holds by typing.
_Avoid_: Command palette, search bar

**Reserved name**:
A word the Designer uses for a page address of its own (wall, pictures, music, log, photos, waiting). A photobook with that title gets "-book" after it in its address.

**Photo library**:
Every photo already on this Mac for the site, shown once each with the places it is used. **From your library** is the button that hands such photos to an editor.
_Avoid_: Media library, assets

**Arrangement**:
Where every frame on the gallery wall hangs and how big it is. A ready-made arrangement (Grid, Row, Salon) is a starting point; a saved arrangement is kept under a name on this Mac and is not part of the site.
_Avoid_: Layout, template

**Room preview**:
The small live view of the 3D room inside a Designer editor, showing what is on the page now instead of what the site has.

**Place**:
One of the four fixed spots in the 3D room that takes a photo (a slot in the code). A place with several photos gives each a **turn**: one per day. A photo may carry a **season**, and is then shown only in that season.

**Loudness**, **Level**:
How loud a recording sounds, measured in LUFS; and the loudness all measured recordings are played at.
_Avoid_: Volume (that is what a player is set to), gain

**Tracklist**:
What is played when in a DJ set: lines with a start time, a title and sometimes an artist.
_Avoid_: Playlist, setlist

**Hidden (recording)**:
Kept on this Mac and on the Designer's list, but not shown, played or uploaded.
_Avoid_: Removed, unpublished

**Safety copy**:
A copy of Heard's file as it was, made before every save, which can be put back from the Designer.
_Avoid_: Backup, version

**Listened again**:
The days a release was heard after the first time.
