const {expect}=require('playwright/test');
async function nav(page,tab){await page.locator('#tab-'+tab+':visible,#mobile-nav [data-tab="'+tab+'"]:visible').click();}
async function toggleHomeView(page){
 await nav(page,'profile');
 await expect(page.locator('#profile-simple-view')).toBeVisible();
 await page.locator('#profile-simple-view').click();
 await nav(page,'dashboard');
}
module.exports={toggleHomeView};
