"""Run with the account lab's Playwright installation. No network or player save."""
import os
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


PLAY = Path(__file__).resolve().parents[1] / "site" / "play"


def verify(browser, revision, width, theme):
    page = browser.new_page(viewport={"width": width, "height": 640})

    def serve(route):
        url = urlsplit(route.request.url)
        if url.netloc != "idle.test" or not re.fullmatch(r"/[a-z0-9-]+\.(?:html|css|mjs)", url.path):
            route.abort()
            return
        path = PLAY / url.path[1:]
        source = path.read_text(encoding="utf-8")
        if path.name == "index.html":
            # Mount only the real editor, with no background game or save loop.
            source = re.sub(r"<script[^>]*></script>", "", source)
        if path.name == "class-kits.mjs":
            source, count = re.subn(r"export const NEW_ARENA_CLASS_KIT=[^;]+;",
                                    f"export const NEW_ARENA_CLASS_KIT={revision};", source)
            assert count == 1
        route.fulfill(body=source, content_type={".css": "text/css", ".mjs": "text/javascript",
                                                ".html": "text/html"}[path.suffix])

    page.route("**/*", serve)
    page.goto("https://idle.test/index.html")
    page.evaluate("theme=>document.documentElement.dataset.vigilTheme=theme", theme)
    count = page.evaluate("""async revision=>{
      const {createGroupEditor}=await import("./battle-group-editor.mjs");
      const {GROUP_CLASSES}=await import("./battle-group-classes.mjs");
      const {initialBattleGroup,initialRecruitGroup,selectGroupClass,normalizeRecruitChoices}=await import("./battle-group.mjs");
      const {specialtySkills}=await import("./specialty-skills.mjs");
      const $=id=>document.getElementById(id);
      const check=(pass,label)=>{if(!pass)throw Error(label)};
      $("arenaFighterDialog").showModal();
      $("characterClassOptions").hidden=false;
      let group,changes=0,opened=0;
      const editor=createGroupEditor((id,c)=>{
        changes++;
        group=normalizeRecruitChoices(selectGroupClass(group,id,c.race,c.mainClass,c.id));
        editor.render(group);
      });
      function show(c,level){
        group=selectGroupClass(initialBattleGroup(),"member1",c.race,c.mainClass,c.id);
        if(level!==null)group.member1.recruitment={active:true,level,xp:0};
        group.member1.classes[c.id].mastery.level=49;
        editor.render(group);
      }
      const states=()=>[...document.querySelectorAll("#classSkillPath li")].map(e=>e.dataset.state).join("|");
      for(const c of Object.values(GROUP_CLASSES)){
        show(c,40);
        const before=JSON.stringify(group);
        for(const nested of [false,true]){
          if(nested)document.querySelector("[data-main-info="+c.mainClass+"]").click();
          const button=document.querySelector((nested?"[data-path-info=":"[data-class-info=")+c.id+"]");
          const rect=button.getBoundingClientRect();
          check(rect.width>=44&&rect.height>=44,c.id+" tap target");
          button.click();
          const dialog=$("classInfoDialog");
          check(dialog.open&&$("classInfoHeading").textContent===c.name,c.id+" heading");
          for(const d of [dialog,$("arenaFighterDialog")])check(d.scrollWidth<=d.clientWidth+1,c.id+" width");
          if(revision>=2){
            check(states()==="Unlocked|Unlocked|Next unlock",c.id+" level 40");
            const text=$("classSkillPath").textContent;
            if(revision===3&&c.role==="support"){
              check(text.includes("%")&&$("classInfoAction").textContent.includes("do not stack"),c.id+" opening");
            }
            check(text.includes("mastery 1")&&text.includes("mastery 50"),"bonus scaling");
            for(const s of specialtySkills(c.id))check(text.includes(s.name)&&text.includes(s.description),c.id+" preview");
            check(document.activeElement===$("classInfoClose")&&dialog.scrollTop===0,c.id+" focus");
          }else check(!$("classSkillPath"),"old guide");
          $("classInfoClose").click();
          if(nested){check($("mainInfoDialog").open,"nested");$("mainInfoClose").click()}
          opened++;
        }
        check(before===JSON.stringify(group)&&changes===0,c.id+" roster changed");
      }
      if(revision>=2){
        show(GROUP_CLASSES.oathkeeper,29);
        document.querySelector("[data-class-info=oathkeeper]").click();
        check(states()==="Next unlock|Locked|Locked","level 29");
        for(const level of [30,39,40,49,50]){
          group.member1.recruitment.level=level;editor.render(group);
          check(states()===(level<40?"Unlocked|Next unlock|Locked":level<50?"Unlocked|Unlocked|Next unlock":"Unlocked|Unlocked|Unlocked"),"level "+level);
          const text=$("classChoiceStatus").textContent;
          check(text.includes(level===50?"All Arena skills unlocked":"Next Arena skill at Lv "+(level<40?40:50)),"next unlock");
        }
        $("classInfoClose").click();
        show(GROUP_CLASSES.oathkeeper,null);
        document.querySelector("[data-class-info=oathkeeper]").click();
        check(states()==="Unlocked|Locked|Locked","no recruitment level");
        $("classInfoClose").click();
        const choice=id=>document.querySelector("[data-choice="+id+"]");
        group=initialRecruitGroup();
        group.member1.recruitment.level=42;
        editor.render(group);
        check(choice("grimwarden").textContent.includes("Lv 1"),"untrained preview");
        document.querySelector("[data-class-info=grimwarden]").click();
        check(states()==="Next unlock|Locked|Locked","new path does not inherit abilities");
        $("classInfoClose").click();
        choice("Wizard").click();
        check(!changes,"browsing another main is still a draft");
        choice("beastcaller").click();
        check(group.member1.recruitment.level===1&&choice("beastcaller").getAttribute("aria-pressed")==="true","level 1 intent");
        check($("classChoiceStatus").textContent.includes("New paths start at Lv 1"),"path hint");
        check(!$("arenaFighterDialog").querySelector("button[data-choice]:disabled"),"earlier choices remain accessible");
        for(const target of document.querySelectorAll("button[data-choice]")){
          const box=target.getBoundingClientRect();
          check(box.width>=44&&box.height>=44,"class tap target");
        }
        check($("arenaFighterDialog").scrollWidth<=$("arenaFighterDialog").clientWidth+1,"path picker width");
        choice("Knight").click();
        check(choice("oathkeeper").textContent.includes("Lv 42"),"stored path label");
        document.querySelector("[data-class-info=oathkeeper]").click();
        check(states()==="Unlocked|Unlocked|Next unlock","stored path preview");
        $("classInfoClose").click();
        choice("oathkeeper").click();
        check(group.member1.recruitment.level===42,"return through picker");
      }
      return opened;
    }""", revision)
    page.close()
    assert count == 62
    print(f"PASS revision {revision}, {theme}, {width}px, {count} direct and nested previews")


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN"))
        try:
            verify(chromium, 1, 320, "blue")
            verify(chromium, 2, 320, "blue")
            verify(chromium, 2, 390, "grim")
            verify(chromium, 3, 320, "blue")
            verify(chromium, 3, 390, "grim")
        finally:
            chromium.close()
