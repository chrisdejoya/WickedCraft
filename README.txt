WICKED THEORYCRAFT
Standalone edition for build 36823 · Revision 184862

Open site/theorycraft.html after extracting the complete folder. The website index opens the same page. Keep all resources in their original folders. If you downloaded the small patch, extract it into the existing Wicked-Theorycraft-36823 folder that contains site and tools, allowing matching files to be replaced. The patch reuses the existing artwork, fonts, class data and videos.

BUILD MANAGEMENT

Start with the empty level 1 build. Rename it or use New for another empty build. Save as copies the current build, including the loadout and character inputs. Use the list in the top center to switch. The menu contains rename, delete, export and import. Stored builds are private to the browser and location. Export each build to move to another device or keep a backup. Imports create a new build. Previous prototype exports in JSON are supported. The old example and comparison slots are not loaded automatically.

PLANNING

Select a class from the header or use the arrows. Open each passive to read its description and activation conditions. These descriptions use class keyword records. Some effects are conditional, some have incomplete text, and they do not automatically apply to every loadout.

Single-click an item to inspect. Double-click or double-tap to equip it. You can also use the Equip button. Click a specific loadout slot to look for a replacement across classes. The cross clears a slot. When both slots of a trait type or all six rune slots are full, choose which one to replace. Level and compatibility warnings allow experimentation.

Runes are grouped by Cerim and Mainhand, traits by tier, and gear by weapon type or armor slot. Rune controls include playback, half speed, automatic previews and full screen. Selecting a rune displays its calculations. Empty Health and Rune base overrides follow the model. Equipment totals use base stats. The effect list identifies traits that the simulator cannot apply. Estimates may omit secondary hits, runtime conditions and affixes. The app has 256 matching previews. Cerim Star has no matching clip. Some armor names come from asset files and are marked accordingly.

OFFLINE

For an Android tablet, serve site over private HTTPS. Open the menu and use Offline access, then Save for offline use. Wait for confirmation. Allow about 300 MB. Reload and test in airplane mode before travel. To update a previously cached version use a new folder URL, then save for offline use there. Export builds before changing URLs. Direct desktop opening requires no server.

UPDATES

Build & updates checks the installed build_version.json. To compare tracked files and records, run the following command from tools with Node.js installed.

node .\Check-Patch.cjs "C:\Program Files (x86)\Steam\steamapps\common\NoRestForTheWicked" --deep

Load the resulting JSON report in Build & updates. A mismatch disables damage estimates. The checker does not modify game files or update the snapshot.
