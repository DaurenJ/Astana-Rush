import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':512,'height':512})
        for name in sys.argv[1:]:
            svg = open(name+'.svg').read()
            await pg.set_content(f"<html><body style='margin:0'>{svg.replace('<svg ','<svg width=512 height=512 ',1)}</body></html>")
            await pg.screenshot(path=f'/tmp/icon_{name}.png')
        await b.close()
asyncio.run(main())
