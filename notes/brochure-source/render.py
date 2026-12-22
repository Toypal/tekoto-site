import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page()
        await pg.goto('file:///home/claude/brochure/brochure.html');await pg.wait_for_load_state('networkidle');await pg.evaluate('document.fonts.ready')
        await pg.pdf(path='Tekoto-Brochure.pdf',prefer_css_page_size=True,print_background=True)
        await b.close()
asyncio.run(main())
