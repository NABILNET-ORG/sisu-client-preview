const propertyGallery = document.querySelector('.property-gallery');
const propertyTabList = propertyGallery.querySelector('.property-tabs');
const propertyTabs = [...propertyTabList.querySelectorAll('[role="tab"]')];
const propertyPanels = propertyTabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

function selectProperty(index) {
  propertyTabs.forEach((tab, tabIndex) => {
    const selected = tabIndex === index;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    propertyPanels[tabIndex].hidden = !selected;
  });
}

function navigateProperties(event) {
  const currentIndex = propertyTabs.indexOf(document.activeElement);
  const count = propertyTabs.length;
  let nextIndex;
  switch (event.key) {
    case 'ArrowRight': nextIndex = (currentIndex + 1) % count; break;
    case 'ArrowLeft': nextIndex = (currentIndex + count - 1) % count; break;
    case 'Home': nextIndex = 0; break;
    case 'End': nextIndex = count - 1; break;
    default: return;
  }
  event.preventDefault();
  selectProperty(nextIndex);
  propertyTabs[nextIndex].focus();
}

propertyPanels.forEach((panel, index) => {
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', propertyTabs[index].id);
  panel.tabIndex = 0;
});
propertyTabs.forEach((tab, index) => tab.addEventListener('click', () => selectProperty(index)));
propertyTabList.addEventListener('keydown', navigateProperties);
selectProperty(0);
propertyGallery.classList.add('is-gallery-ready');
propertyTabList.hidden = false;
