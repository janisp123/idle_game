"""Zero-dependency checks for the public static landing page."""

from html.parser import HTMLParser
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit


SITE = Path(__file__).resolve().parents[1] / "site"


class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = set()
        self.links = []
        self.tags = set()
        self.lang = None
        self.stylesheet = False
        self.favicon = False
        self.play_controls = []
        self.anchors = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        self.tags.add(tag)
        if tag == "a":
            self.anchors.append(values)
        if tag in ("a", "button") and "button-play" in values.get("class", "").split():
            self.play_controls.append((tag, values))
        if tag == "html":
            self.lang = values.get("lang")
        if values.get("id"):
            assert values["id"] not in self.ids, f"Duplicate HTML ID: {values['id']}"
            self.ids.add(values["id"])
        for key in ("href", "src"):
            if values.get(key):
                self.links.append(values[key])
        if tag == "link" and values.get("rel") == "stylesheet":
            self.stylesheet = True
        if tag == "link" and values.get("rel") == "icon":
            self.favicon = True


def check():
    required = ("index.html", "styles.css", "favicon.svg")
    for name in required:
        path = SITE / name
        assert path.is_file() and path.stat().st_size > 0, f"Missing or empty {name}"

    html = (SITE / "index.html").read_text(encoding="utf-8")
    css = (SITE / "styles.css").read_text(encoding="utf-8")
    icon = (SITE / "favicon.svg").read_text(encoding="utf-8")
    parser = SiteParser()
    parser.feed(html)
    parser.close()

    assert parser.lang == "en", "Declare the document language"
    assert parser.stylesheet and parser.favicon, "Stylesheet and icon are required"
    assert {"header", "nav", "main", "footer", "h1", "h2"}.issubset(parser.tags)
    assert {"main", "vision", "library"}.issubset(parser.ids)
    for phrase in ("The Long Vigil", "Coins and combat experience", "Earn your equipment", "may be reset", "Progression limits prevent endless rewards"):
        assert phrase in html, f"Missing current alpha landing information: {phrase}"
    assert "hobby" in parser.ids, "Hobby-project statement must be on landing page"
    for phrase in ("A Hobby,", "Not a Business", "personal hobby project, not a business model", "coding and game development", "reliable servers", "hosting and development costs", "loss of progress are possible", "Constructive feedback is always welcome"):
        assert phrase in html, f"Missing HOBBY-002 statement: {phrase}"
    assert "It will always be 100% free." not in html
    # Keep a single stable Play Now entry on the landing page.
    assert len(parser.play_controls) == 1, "Landing page needs exactly one Play Now control"
    play_tag, play_attrs = parser.play_controls[0]
    play_entry = SITE / "play" / "index.html"
    if play_entry.is_file():
        assert play_entry.stat().st_size > 0, "Playable entrypoint is empty"
        assert play_tag == "a", "When playable, Play Now must be a real link"
        assert play_attrs.get("href") == "./account/", "Play Now must point to the local account gate"
        assert "disabled" not in play_attrs, "A playable link must be enabled"
        assert "No playable build yet" not in html, "Remove the not-yet-playable message when game ships"
    else:
        assert play_tag == "button", "Before gameplay exists, Play Now must not be a dead link"
        assert "disabled" in play_attrs, "Before gameplay exists, Play Now must be disabled"
        assert "No playable build yet" in html, "State clearly that no game is playable"
    assert "@media (max-width: 560px)" in css, "Phone layout rules are required"
    assert "prefers-reduced-motion" in css, "Respect reduced-motion settings"
    assert "<svg " in icon and "</svg>" in icon, "Favicon must be valid-looking SVG"

    # Exact lossless encoding of the owner-approved arena image.
    hero_path = SITE / "assets" / "gladiator-shield-clash.png"
    assert hero_path.is_file(), "Missing gladiator hero artwork"
    hero_data = hero_path.read_bytes()
    assert hero_data[:8] == b"\x89PNG\r\n\x1a\n", "Hero must be a valid PNG"
    import hashlib
    header = f"blob {len(hero_data)}\0".encode()
    assert hashlib.sha1(header + hero_data).hexdigest() == "11522d67305f559631570afd17e4baa7d1cb6c88", "Original hero artwork changed"
    assert 'src="./assets/gladiator-shield-clash.png"' in html
    assert "hero-art-painted" in html and "fate-emblem" not in html
    assert "two-handed sword" in html and "shield" in html
    assert html.index('id="vision"') < html.index('id="hobby"')
    readme = (SITE.parent / "README.md").read_text(encoding="utf-8")
    assert readme.index("## The game") < readme.index("## A Hobby, Not a Business")
    assert "It will always be 100% free." not in readme
    assert "personal hobby project, not a business model" in readme
    theme = (SITE / "grimdark.css").read_text(encoding="utf-8")
    assert ".hero-art.hero-art-painted img" in theme
    assert "object-fit: contain" in theme, "Keep the complete painting visible"

    # The old CSS cache could leave the original high-resolution painting at
    # natural dimensions, cropped within a fixed-height decorative container.
    # Changing the CSS URLs refreshes the styles; the inline sizing fallback
    # protects the image if an older stylesheet is served.
    assert 'href="./styles.css?v=20261125-gladiator-hero"' in html
    assert 'href="./grimdark.css?v=20261125-gladiator-hero"' in html
    assert ".hero-art.hero-art-painted > img" in html
    assert "max-width: 100%" in html and "height: auto" in html
    assert ".hero-art.hero-art-painted::before" in html
    assert "content: none !important" in html, "Old decorative overlays must be hidden"

    def verify_links(page_parser, root):
        for attrs in page_parser.anchors:
            href = attrs.get("href", "")
            host = urlsplit(href).hostname
            if host in ("github.com", "discord.gg"):
                assert attrs.get("target") == "_blank", f"External community link must open a new tab: {href}"
                rel = set(attrs.get("rel", "").split())
                assert {"noopener", "noreferrer"}.issubset(rel), f"Missing secure new-tab rel: {href}"
            elif href.startswith(("#", "./", "../")):
                assert attrs.get("target") != "_blank", f"Internal site link must stay in same tab: {href}"
        for link in page_parser.links:
            parsed = urlsplit(link)
            if parsed.scheme in ("https", "http", "mailto"):
                continue
            if parsed.scheme or parsed.netloc:
                raise AssertionError(f"Unsupported link: {link}")
            if parsed.path:
                target = (root / unquote(parsed.path)).resolve()
                assert target.is_relative_to(SITE.resolve()), f"Link escapes site: {link}"
                assert target.exists(), f"Broken local link: {link}"
                if target.is_dir():
                    assert (target / "index.html").is_file(), f"Directory link lacks index.html: {link}"
            if parsed.fragment and not parsed.path:
                assert unquote(parsed.fragment) in page_parser.ids, f"Missing anchor: {link}"

    verify_links(parser, SITE)
    checked_links = len(parser.links)
    if play_entry.is_file():
        account_root = SITE / "account"
        account_html = (account_root / "index.html").read_text(encoding="utf-8")
        account_parser = SiteParser()
        account_parser.feed(account_html)
        account_parser.close()
        assert account_parser.lang == "en" and account_parser.stylesheet and account_parser.favicon
        assert not {"form", "input", "script"} & account_parser.tags, "Preview must not collect credentials"
        assert len(re.findall(r"<button[^>]*\bdisabled\b", account_html)) == 2
        assert 'href="../play/"' in account_html and "Continue local alpha" in account_html
        assert "No account information is collected" in account_html
        verify_links(account_parser, account_root)
        checked_links += len(account_parser.links)

    if play_entry.is_file():
        play_root = SITE / "play"
        required_game = ("index.html", "engine.mjs", "loot.mjs", "production.mjs", "game.css",
                         "assets/hunting.webp", "assets/mining.webp", "armour.mjs", "smith.mjs", "arena-wallet.mjs")
        for name in required_game:
            asset = play_root / name
            assert asset.is_file() and asset.stat().st_size, f"Missing game asset: {name}"
        legacy_root = SITE.parent / "tools" / "fixtures" / "legacy-ui"
        legacy_assets = ("app.mjs", "character-stats.mjs", "combat-flow.mjs", "login-report-ui.mjs",
                         "login-report.mjs", "result-readout.mjs", "team-view.mjs",
                         "iron-ui.css", "login-report.css", "team-ui.css")
        for name in legacy_assets:
            fixture = legacy_root / name
            assert fixture.is_file() and fixture.stat().st_size, f"Missing legacy UI fixture: {name}"
            assert not (play_root / name).exists(), f"Legacy UI fixture leaked into the published site: {name}"
        game_html = play_entry.read_text(encoding="utf-8")
        game_parser = SiteParser()
        game_parser.feed(game_html)
        game_parser.close()
        assert game_parser.lang == "en", "Game must declare English document language"
        assert game_parser.stylesheet and game_parser.favicon, "Game CSS/favicon missing"
        assert {"game","raceChoice","mainClassChoice","specialClassChoice","classInfoDialog","classInfoHeading","classInfoPassiveName","classInfoPassiveEffect","classInfoPrimaryName","classInfoPrimaryEffect","classInfoPrimaryCooldown","classInfoSecondaryName","classInfoSecondaryEffect","classInfoSecondaryCooldown","classInfoClose","characterClassOptions","battleFighters","arenaPlayers","arenaEnemies","arenaEnvironment","battleCalculation","battlePercent","arenaLiveBoard","worldBossFight","worldBossBack","towerStop","arenaFighterDialog","arenaFighterProgress","classInfoAttributes","classInfoGrowth","raidPanel","raidChoices","raidBuff","raidBattle","raidBossHealth","raidTimer"}.issubset(game_parser.ids), "Missing manager UI"
        assert game_html.count('id="arenaLiveBoard"') == 1, "Exactly one shared fight board"
        assert game_html.index('id="fightPlanning"') < game_html.index('id="arenaLiveGrid"') < game_html.index('id="arenaPlayers"') < game_html.index('id="arenaEnemies"'), "Fight board must be above both rosters"
        assert not {"towerLiveBoard","raidLiveBoard","worldBossBattle"} & game_parser.ids, "Every mode must use the single fight board"
        assert not {"currentWork","workXP","nextWork","activityLevels","resourceList"} & game_parser.ids, "No noncombat activity or resource panels"
        assert not {"progressPanel","progressFeed","arenaFightDialog","loginReport","battleGroupPanel","stanceInfoDialog","tacticButtons"} & game_parser.ids, "Removed reports must not return"
        assert not {"weaponButtons","armourButtons"} & game_parser.ids, "Manual equipment controls must not return"
        assert not ({"activityChoices","queuePlanner","wagonQueue","smithBuy","itemGrade","itemQuality","armourChoice","teamFighterChoice"} & game_parser.ids), "Obsolete player controls"
        assert not re.search(r"<select\b", game_html), "Public manager must use buttons, never dropdowns"
        assert "classChoiceStatus" in game_parser.ids, "Class draft must be distinguishable from active class"
        assert "arena-art" not in game_html, "No unrelated generic arena painting"
        assert "battleCalculation" in game_html and "max=\"100\"" in game_html
        assert "manager-app.mjs" in game_html and "manager-ui.css" in game_html
        assert "role=\"progressbar\"" in game_html or "<progress" in game_html
        assert (play_root / "manager-app.mjs").is_file()
        assert (play_root / "manager-migration.mjs").is_file()
        verify_links(game_parser, play_root)
        checked_links += len(game_parser.links)
        engine_source = (play_root / "engine.mjs").read_text(encoding="utf-8")
        activity_ids = re.findall(r"^\s*([a-z_]+): task\(", engine_source, re.MULTILINE)
        assert len(activity_ids) == 11 and len(set(activity_ids)) == 11, "Expected eleven distinct activities"
        scene_aliases = {"foraging": "gathering", "smithing": "smelting",
                         "construction": "masonry", "farming": "gathering", "training": "masonry"}
        for activity_id in activity_ids:
            name = scene_aliases.get(activity_id, activity_id) + ".webp"
            picture = play_root / "assets" / name
            raw = picture.read_bytes()
            assert len(raw) > 30_000, f"Activity painting suspiciously small: {name}"
            assert raw[:4] == b"RIFF" and raw[8:12] == b"WEBP", f"Invalid WebP: {name}"
        # Archived activity art must remain byte-identical and never leak into
        # the published tree or an active/legacy scene mapping.
        retired_art = {
            "alchemy.webp": "72a890f2c1e0d2906b4a33383b480db2ebe91524",
            "assassination.webp": "d4f210fcb7851b923f65c3109b0f401a0be0c4fb",
            "bandit_raiding.webp": "c27c20bae98f4bd09945c135a35fb903de11b1ba",
            "burglary.webp": "dd6e6f5f148f8daa4d212f8574fa649e825bcb44",
            "caravan_plundering.webp": "2ad62fdcc0b5aefec1f4d03dcb136d789a6b8373",
            "carpentry.webp": "902de0d9aa0afcf40c711fce757913b525186637",
            "cattle_rustling.webp": "d210cdc220f071d1cf17fcee24a01e5acb55572d",
            "extortion.webp": "ac11055dfe43d79c3711efe0eed0dd946a14b768",
            "grave_robbing.webp": "7a454b97966e3f7b88be9d3810009297fa065fe5",
            "highway_robbery.webp": "8b15586ddeb4d29309feb302c03a47f4d9f1ec3e",
            "kidnapping.webp": "187e2d1c5b3c086dca8443f2475aac2dff10f225",
            "slave_raiding.webp": "491f95d7e1ec7feb8ee1e6c296e007c21aa8f15f",
        }
        required_scenes = {scene_aliases.get(activity_id, activity_id) + ".webp"
                           for activity_id in activity_ids}
        assert not required_scenes.intersection(retired_art), "Retired art still required by engine activities"
        archive = SITE.parent / "tools" / "fixtures" / "retired-art"
        for name, digest in retired_art.items():
            assert not (play_root / "assets" / name).exists(), f"Retired painting still published: {name}"
            data = (archive / name).read_bytes()
            assert hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() == digest, f"Archive changed: {name}"
        # Search executable sources and developer fixtures for literal filenames;
        # the dynamic legacy scene path is covered by required_scenes above.
        for root in (SITE, SITE.parent / "tools"):
            for source in root.rglob("*"):
                if not source.is_file() or source.resolve() == Path(__file__).resolve():
                    continue
                if source.suffix not in (".mjs", ".js", ".html", ".css", ".py", ".json", ".svg"):
                    continue
                contents = source.read_text(encoding="utf-8")
                for name in retired_art:
                    assert name not in contents, f"Retired art reference in {source}: {name}"
        assert "prefers-reduced-motion" in (play_root / "game.css").read_text(encoding="utf-8")
        theme = (legacy_root / "iron-ui.css").read_text(encoding="utf-8")
        assert "prefers-reduced-motion" in theme, "Respect reduced-motion users"
        assert theme.count("{") == theme.count("}"), "Mismatched CSS theme braces"

    print(f"PASS: landing page, Play Now contract, game assets and {checked_links} local/external links")


if __name__ == "__main__":
    check()
