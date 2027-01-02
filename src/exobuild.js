// Expansion 3.1: the new buildings of Hell, the Edenic Realm and Oblivion, with the materials they make, store and use,
// and the accident that ends the run. Every building does something concrete, and every copy counts.
import { global, p_on } from './vars.js';
import { loc } from './locale.js';
import { powerCostMod } from './functions.js';
import { jobScale } from './jobs.js';
import { exHooks } from './expansion2.js';

// ------------------------------------------------------------------ resources
// path: how far along the road (tech obl_path) you must be before it shows up on its own
export const obResources = { Voidstone: 0, Gloomglass: 0, Dreamsilk: 1, Starbone: 3, Stillwater: 4 };
export const hellResources = { Brimstone: 1, Hellsteel: 2, Ichor: 3 };      // number: how far along Hell's new road (tech hell_march)
export const edenResources = { Ambrosia: 0, Sunsteel: 2, Halolight: 3 };    // same for Eden (tech heaven)
export const oceanResources = { Pearl: 2 };                                 // same for the Deep Ocean (tech ocean)
export const diveResources = { Black_Coral: 1, Sea_Amber: 2 };              // what divers learn to find later (tech ocean_dive)
// the other ones each come from a place of their own, once you know the research named here
export const seaResources = { Glowkelp: 'ocean_glow', Moon_Jelly: 'ocean_moon', Tidesteel: 'ocean_forge', Sunken_Tablet: 'ocean_tablet' };
export const exMaterials = Object.keys(oceanResources).concat(Object.keys(diveResources), Object.keys(seaResources), Object.keys(hellResources), Object.keys(edenResources), Object.keys(obResources));
const groups = { ocean: Object.keys(oceanResources).concat(Object.keys(diveResources), Object.keys(seaResources)), obl: Object.keys(obResources), hell: Object.keys(hellResources), eden: Object.keys(edenResources) };
const baseStore = 2500;

// ------------------------------------------------------------------ buildings
// s: which section it is saved in (eden unless given), zone: what upgrades it, make: per second, burn: used up per second,
// use: MW needed (gets an on/off switch), toggle: an on/off switch without using power, power: MW made, store: storage (@obl, @hell, @eden: each material of that place),
// house: citizens, troops: soldiers, know / omni / money: storage for those, morale: max morale,
// libs: % more max Knowledge from the city's Libraries,
// bonus: made on the side, once you know the research of that resource,
// seg: a project that only works once every segment is built
// divers: % more found by every Pearl Diver, moon: days the Moon Jellies stay longer (both before and after the full moon),
// forges: % more from Tide Forges, craft: % more from crafting, trade: trade routes,
// cargo: % of your storage of one random resource, every day
// tide: of every Deep Sea material you know, at each full moon, turbines: % more power from Tide Turbines,
// genes: % faster gene sequencing, interest: % of your Money every day, luck: % more random events
// (glow_village, tide_fort and scale_barracks were homes and barracks before 3.20.0; the names in the save stayed)
const all = v => ({ '@obl': v });
export const obBuildings = {
    // The Hell planet: Soul Gems long before the fortress, so there are some saved up for the Black Hole reset
    soul_sifter:     { s: 'portal', zone: 'early', reqs: { soul_sift: 1 }, cost: { Money: 90000, Steel: 20000, Polymer: 10000 }, mult: 1.3, use: 50, make: { Soul_Gem: 1 / 3600 } },
    // The Deep Ocean of the home planet (interstellar age): the Coral Shelf, the Twilight Trench and the Sunken City
    kelp_farm:       { s: 'space', zone: 'ocean', reqs: { ocean: 1 }, cost: { Money: 900000, Titanium: 90000, Polymer: 45000 }, mult: 1.25, toggle: true, make: { Food: 40 }, bonus: { Glowkelp: 0.03 } },
    glow_village:    { s: 'space', zone: 'ocean', reqs: { ocean: 2, ocean_glow: 1 }, cost: { Money: 2100000, Pearl: 150, Glowkelp: 200 }, mult: 1.25, divers: 5 },
    tide_turbine:    { s: 'space', zone: 'ocean', reqs: { ocean: 1 }, cost: { Money: 1050000, Steel: 135000, Alloy: 60000 }, mult: 1.25, power: 18 },
    reef_homes:      { s: 'space', zone: 'ocean', reqs: { ocean: 1 }, cost: { Money: 1350000, Titanium: 120000, Nano_Tube: 30000 }, mult: 1.25, house: 3 },
    sub_pen:         { s: 'space', zone: 'ocean', reqs: { ocean: 1 }, cost: { Money: 975000, Steel: 120000, Iridium: 12000 }, mult: 1.25, store: { Steel: 120000, Titanium: 80000, Alloy: 60000, Polymer: 60000, Iridium: 40000, Adamantite: 30000 } },
    descent_cable:   { s: 'space', seg: 25, reqs: { ocean: 1 }, cost: { Money: 1350000, Steel: 135000, Nano_Tube: 37500 } },
    pearl_diver:     { s: 'space', zone: 'ocean', reqs: { ocean: 2 }, cost: { Money: 1800000, Adamantite: 45000 }, mult: 1.25, use: 12, seats: 1 },
    vent_plant:      { s: 'space', zone: 'ocean', reqs: { ocean: 2 }, cost: { Money: 2250000, Infernite: 450, Pearl: 100 }, mult: 1.25, power: 45 },
    pearl_vault:     { s: 'space', zone: 'ocean', reqs: { ocean: 2 }, cost: { Money: 1500000, Steel: 180000, Pearl: 75 }, mult: 1.22, store: { '@ocean': 1500 } },
    trench_mine:     { s: 'space', zone: 'ocean', reqs: { ocean: 2 }, cost: { Money: 2250000, Titanium: 180000, Pearl: 125 }, mult: 1.25, use: 20, make: { Iridium: 2, Adamantite: 1.5, Infernite: 0.02 } },
    coral_bank:      { s: 'space', zone: 'ocean', reqs: { ocean: 2, ocean_dive: 1 }, cost: { Money: 2250000, Pearl: 200, Black_Coral: 150 }, mult: 1.25, money: 5000000, interest: 0.02 },
    moon_well:       { s: 'space', zone: 'ocean', reqs: { ocean: 2, ocean_moon: 1 }, cost: { Money: 2700000, Glowkelp: 300, Moon_Jelly: 150 }, mult: 1.25, tide: 25 },
    octopus_shop:    { s: 'space', zone: 'ocean', reqs: { ocean: 2, ocean_dive: 1 }, cost: { Money: 3000000, Pearl: 200, Black_Coral: 200 }, mult: 1.25, craft: 4 },
    pressure_lock:   { s: 'space', seg: 40, reqs: { ocean: 2 }, cost: { Money: 2250000, Adamantite: 75000, Pearl: 100 } },
    sunken_library:  { s: 'space', zone: 'ocean', reqs: { ocean: 3 }, cost: { Money: 3750000, Graphene: 90000, Pearl: 500 }, mult: 1.25, know: 15000, libs: 10, bonus: { Sunken_Tablet: 0.01 } },
    whale_post:      { s: 'space', zone: 'ocean', reqs: { ocean: 3 }, cost: { Money: 4000000, Graphene: 80000, Pearl: 400 }, mult: 1.25, trade: 2 },
    tide_guard:      { s: 'space', zone: 'ocean', reqs: { ocean: 3 }, cost: { Money: 3750000, Adamantite: 120000, Pearl: 375 }, mult: 1.25, troops: 4 },
    siren_hall:      { s: 'space', zone: 'ocean', reqs: { ocean: 3 }, cost: { Money: 3000000, Nano_Tube: 90000, Pearl: 450 }, mult: 1.3, use: 15, luck: 5 },
    amber_lab:       { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_dive: 2 }, cost: { Money: 4500000, Black_Coral: 375, Sea_Amber: 150 }, mult: 1.25, know: 10000, genes: 3 },
    tide_forge:      { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_forge: 1 }, cost: { Money: 5250000, Black_Coral: 500, Moon_Jelly: 200 }, mult: 1.25, use: 25, burn: { Black_Coral: 0.05, Titanium: 20 }, make: { Tidesteel: 0.04 } },
    tide_fort:       { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_forge: 1 }, cost: { Money: 5250000, Sea_Amber: 150, Tidesteel: 125 }, mult: 1.25, moon: 1, forges: 5 },
    tablet_hall:     { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_tablet: 1 }, cost: { Money: 6000000, Glowkelp: 500, Sunken_Tablet: 100 }, mult: 1.25, know: 30000 },
    leviathan_gate:  { s: 'space', seg: 50, reqs: { ocean: 3 }, cost: { Money: 4500000, Stanene: 120000, Pearl: 300 }, power: 200, boost: 'ocean' },
    // opened by beating the Leviathan (tech ocean_lev)
    rib_halls:       { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_lev: 1 }, cost: { Money: 7500000, Adamantite: 180000, Pearl: 625 }, mult: 1.25, house: 10 },
    maelstrom:       { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_lev: 1 }, cost: { Money: 8250000, Infernite: 1200, Pearl: 700 }, mult: 1.25, turbines: 10 },
    abyss_drill:     { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_lev: 1 }, cost: { Money: 9000000, Titanium: 375000, Pearl: 750 }, mult: 1.25, use: 45, make: { Iridium: 5, Adamantite: 4, Infernite: 0.06 } },
    sunken_hoard:    { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_lev: 1, ocean_dive: 1 }, cost: { Money: 9000000, Pearl: 625, Black_Coral: 625 }, mult: 1.25, money: 16000000, store: { '@ocean': 4000 } },
    scale_barracks:  { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_lev: 1, ocean_forge: 1 }, cost: { Money: 10500000, Black_Coral: 625, Tidesteel: 375 }, mult: 1.25, cargo: 0.5 },
    calm_garden:     { s: 'space', zone: 'ocean', reqs: { ocean: 3, ocean_lev: 1, ocean_moon: 1 }, cost: { Money: 10500000, Glowkelp: 750, Moon_Jelly: 375 }, mult: 1.3, morale: 2 },
    // Hell: the Abyss (Abyssal Path)
    abyss_forge:     { s: 'portal', zone: 'abyss', reqs: { abyss: 1 }, cost: { Money: 2000000000, Infernite: 150000, Adamantite: 6000000 }, mult: 1.25, troops: 10 },
    maw_cistern:     { s: 'portal', zone: 'abyss', reqs: { abyss: 1 }, cost: { Money: 1800000000, Infernite: 120000, Stanene: 6000000 }, mult: 1.25, store: { Infernite: 50000, Adamantite: 2000000, Stanene: 2000000 } },
    // Hell: the Ember Marches
    brim_quarry:     { s: 'portal', zone: 'hell', reqs: { hell_march: 1 }, cost: { Money: 800000000, Adamantite: 2000000 }, mult: 1.15, use: 40, make: { Brimstone: 0.4 } },
    ember_barracks:  { s: 'portal', zone: 'hell', reqs: { hell_march: 1 }, cost: { Money: 1000000000, Brimstone: 150 }, mult: 1.17, troops: 8 },
    sulfur_vault:    { s: 'portal', zone: 'hell', reqs: { hell_march: 1 }, cost: { Money: 700000000, Brimstone: 200 }, mult: 1.14, store: { '@hell': 1500 } },
    ember_lodge:     { s: 'portal', zone: 'hell', reqs: { hell_march: 1 }, cost: { Money: 900000000, Brimstone: 120 }, mult: 1.15, house: 10 },
    magma_tap:       { s: 'portal', zone: 'hell', reqs: { hell_march: 1 }, cost: { Money: 1000000000, Brimstone: 180, Adamantite: 1500000 }, mult: 1.16, power: 120 },
    obsidian_road:   { s: 'portal', seg: 50, reqs: { hell_march: 1 }, cost: { Money: 1000000000, Brimstone: 300, Adamantite: 2000000 } },
    // Hell: the Screaming Canyon
    hellsteel_foundry: { s: 'portal', zone: 'hell', reqs: { hell_march: 2 }, cost: { Money: 1500000000, Brimstone: 500 }, mult: 1.16, use: 90, burn: { Brimstone: 0.4, Infernite: 1 }, make: { Hellsteel: 0.25 } },
    cliff_fort:      { s: 'portal', zone: 'hell', reqs: { hell_march: 2 }, cost: { Money: 1500000000, Brimstone: 700, Hellsteel: 80 }, mult: 1.17, troops: 16 },
    echo_drill:      { s: 'portal', zone: 'hell', reqs: { hell_march: 2 }, cost: { Money: 1500000000, Brimstone: 600, Hellsteel: 60 }, mult: 1.16, use: 60, make: { Adamantite: 50, Infernite: 1.5 } },
    scream_mill:     { s: 'portal', zone: 'hell', reqs: { hell_march: 2 }, cost: { Money: 1800000000, Hellsteel: 150 }, mult: 1.17, power: 260 },
    soul_press:      { s: 'portal', zone: 'hell', reqs: { hell_march: 2 }, cost: { Money: 1800000000, Brimstone: 900, Hellsteel: 150 }, mult: 1.2, use: 80, burn: { Brimstone: 0.3 }, make: { Soul_Gem: 0.003 } },
    chain_exchange:  { s: 'portal', zone: 'hell', reqs: { hell_march: 2 }, cost: { Brimstone: 800, Hellsteel: 120 }, mult: 1.16, money: 3000000000 },
    soul_bridge:     { s: 'portal', seg: 60, reqs: { hell_march: 2 }, cost: { Money: 1500000000, Brimstone: 600, Hellsteel: 250 } },
    // Hell: Pandemonium
    ichor_well:      { s: 'portal', zone: 'hell', reqs: { hell_march: 3 }, cost: { Money: 2500000000, Hellsteel: 500 }, mult: 1.16, use: 140, make: { Ichor: 0.12 } },
    sinner_row:      { s: 'portal', zone: 'hell', reqs: { hell_march: 3 }, cost: { Money: 2500000000, Brimstone: 1500, Hellsteel: 400 }, mult: 1.16, house: 28 },
    infernal_academy: { s: 'portal', zone: 'hell', reqs: { hell_march: 3 }, cost: { Money: 3000000000, Hellsteel: 600, Ichor: 100 }, mult: 1.17, know: 1000000 },
    demon_market:    { s: 'portal', zone: 'hell', reqs: { hell_march: 3 }, cost: { Brimstone: 2000, Ichor: 120 }, mult: 1.17, use: 50, make: { Money: 150000 } },
    hell_reliquary:  { s: 'portal', zone: 'hell', reqs: { hell_march: 3 }, cost: { Money: 2500000000, Hellsteel: 700, Ichor: 80 }, mult: 1.15, store: { '@hell': 5000 } },
    black_forge:     { s: 'portal', seg: 100, reqs: { hell_march: 3 }, cost: { Money: 3000000000, Brimstone: 1500, Hellsteel: 800, Ichor: 200 }, power: 5000, boost: 'hell' },
    // Eden: the Celestial Gardens
    seraph_choir:    { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 3000000000, Asphodel_Powder: 3000, Stanene: 20000000 }, mult: 1.25, use: 25, morale: 2 },
    garden_plenty:   { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 2500000000, Asphodel_Powder: 2000, Adamantite: 15000000 }, mult: 1.2, make: { Ambrosia: 0.2, Food: 5000 } },
    halo_library:    { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 4000000000, Bolognium: 6000000, Stanene: 25000000 }, mult: 1.25, know: 1200000 },
    dew_orchard:     { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 2800000000, Asphodel_Powder: 2500, Nano_Tube: 12000000 }, mult: 1.22, store: { '@eden': 1000, Adamantite: 3000000, Stanene: 3000000, Bolognium: 1000000 } },
    wind_chime:      { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 2200000000, Asphodel_Powder: 1800, Stanene: 15000000 }, mult: 1.22, power: 150 },
    blossom_archive: { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 6000000000, Bolognium: 9000000, Soul_Gem: 8 }, mult: 1.28, use: 30, make: { Knowledge: 5000 } },
    soul_arbor:      { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 4000000000, Asphodel_Powder: 3500, Bolognium: 7000000 }, mult: 1.24, use: 60, make: { Soul_Gem: 0.004 } },
    pilgrim_inn:     { zone: 'gardens', path: 'pilgrim_path', reqs: { gardens: 1 }, cost: { Money: 2600000000, Asphodel_Powder: 2200, Adamantite: 12000000 }, mult: 1.22, house: 15 },
    hymn_stone:      { zone: 'gardens', path: 'pilgrim_path', reqs: { gardens: 1 }, cost: { Money: 3200000000, Asphodel_Powder: 2800, Bolognium: 7000000 }, mult: 1.22, know: 1000000 },
    cradle_souls:    { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 3500000000, Asphodel_Powder: 4000, Soul_Gem: 5 }, mult: 1.22, house: 20 },
    sky_treasury:    { zone: 'gardens', reqs: { gardens: 1 }, cost: { Money: 5000000000, Bolognium: 8000000, Adamantite: 20000000 }, mult: 1.25, money: 5000000000 },
    // Eden: the Sunlit Terraces
    ambrosia_grove:  { zone: 'heaven', reqs: { heaven: 1 }, cost: { Money: 3000000000, Asphodel_Powder: 1500 }, mult: 1.15, use: 40, make: { Ambrosia: 0.4 } },
    cloud_granary:   { zone: 'heaven', reqs: { heaven: 1 }, cost: { Money: 2500000000, Ambrosia: 200 }, mult: 1.14, store: { '@eden': 1500 } },
    terrace_villa:   { zone: 'heaven', reqs: { heaven: 1 }, cost: { Money: 3000000000, Ambrosia: 180 }, mult: 1.15, house: 15 },
    sun_mirror:      { zone: 'heaven', reqs: { heaven: 1 }, cost: { Money: 3000000000, Ambrosia: 200, Stanene: 10000000 }, mult: 1.16, power: 180 },
    honey_press:     { zone: 'heaven', reqs: { heaven: 1 }, cost: { Money: 2500000000, Ambrosia: 150 }, mult: 1.16, use: 20, make: { Food: 20000, Asphodel_Powder: 0.5 } },
    sun_aqueduct:    { seg: 50, reqs: { heaven: 1 }, cost: { Money: 3000000000, Ambrosia: 350, Stanene: 8000000 } },
    // Eden: the Cloud Sea
    sunsteel_smithy: { zone: 'heaven', reqs: { heaven: 2 }, cost: { Money: 4000000000, Ambrosia: 600 }, mult: 1.16, use: 110, burn: { Ambrosia: 0.4, Orichalcum: 20 }, make: { Sunsteel: 0.25 } },
    wing_barracks:   { zone: 'heaven', reqs: { heaven: 2 }, cost: { Money: 4000000000, Ambrosia: 800, Sunsteel: 100 }, mult: 1.17, troops: 18 },
    storm_loom:      { zone: 'heaven', reqs: { heaven: 2 }, cost: { Money: 4000000000, Ambrosia: 700, Sunsteel: 80 }, mult: 1.16, use: 80, make: { Stanene: 90, Nano_Tube: 90 } },
    sky_harbor:      { zone: 'heaven', reqs: { heaven: 2 }, cost: { Ambrosia: 900, Sunsteel: 150 }, mult: 1.17, money: 6000000000 },
    wind_vault:      { zone: 'heaven', reqs: { heaven: 2 }, cost: { Money: 3500000000, Sunsteel: 150 }, mult: 1.16, power: 350 },
    rainbow_bridge:  { seg: 60, reqs: { heaven: 2 }, cost: { Money: 4000000000, Ambrosia: 700, Sunsteel: 250 } },
    // Eden: the First Garden
    halo_spring:     { zone: 'heaven', reqs: { heaven: 3 }, cost: { Money: 5000000000, Sunsteel: 600 }, mult: 1.16, use: 160, make: { Halolight: 0.12 } },
    angel_quarter:   { zone: 'heaven', reqs: { heaven: 3 }, cost: { Money: 5000000000, Ambrosia: 1800, Sunsteel: 500 }, mult: 1.16, house: 35 },
    tree_library:    { zone: 'heaven', reqs: { heaven: 3 }, cost: { Money: 6000000000, Sunsteel: 700, Halolight: 100 }, mult: 1.17, know: 2000000 },
    dawn_choir:      { zone: 'heaven', reqs: { heaven: 3 }, cost: { Money: 5000000000, Ambrosia: 2000, Halolight: 120 }, mult: 1.2, use: 60, morale: 3 },
    first_mint:      { zone: 'heaven', reqs: { heaven: 3 }, cost: { Money: 5000000000, Sunsteel: 800, Halolight: 80 }, mult: 1.15, store: { '@eden': 5000 } },
    world_tree:      { seg: 100, reqs: { heaven: 3 }, cost: { Money: 6000000000, Ambrosia: 1500, Sunsteel: 800, Halolight: 200 }, house: 500, boost: 'heaven' },
    // Oblivion: buildings from before 3.1
    void_anchor:     { reqs: { oblivion: 1 }, cost: { Money: 5000000000, Neutronium: 5000000, Orichalcum: 6000000 }, mult: 1.25, store: { '@obl': 1000, Neutronium: 2000000, Orichalcum: 2000000 } },
    void_lantern:    { reqs: { oblivion: 1 }, cost: { Money: 6000000000, Neutronium: 6000000, Soul_Gem: 10 }, mult: 1.24, know: 750000, omni: 300 },
    entropy_siphon:  { reqs: { oblivion: 2 }, cost: { Money: 8000000000, Orichalcum: 10000000, Stanene: 40000000 }, mult: 1.25, use: 100, make: { Money: 300000 } },
    memory_well:     { reqs: { oblivion: 2 }, cost: { Money: 9000000000, Orichalcum: 9000000, Asphodel_Powder: 9000 }, mult: 1.24, morale: 2 },
    hollow_forge:    { reqs: { oblivion: 2 }, cost: { Money: 9500000000, Neutronium: 9000000, Adamantite: 40000000 }, mult: 1.25, troops: 15 },
    null_garden:     { reqs: { oblivion: 2 }, cost: { Money: 8500000000, Stanene: 30000000, Nano_Tube: 30000000 }, mult: 1.24, make: { Food: 40000 } },
    bone_cathedral:  { reqs: { oblivion: 2 }, cost: { Money: 7000000000, Neutronium: 8000000, Soul_Gem: 20 }, mult: 1.22, house: 25 },
    echo_vault:      { reqs: { oblivion: 3 }, cost: { Money: 20000000000, Neutronium: 30000000, Soul_Gem: 40 }, mult: 1.3, store: all(10000) },
    // Oblivion: big projects that keep working once they are finished
    drowned_vault:   { seg: 40, reqs: { obl_path: 1 }, cost: { Money: 5000000000, Voidstone: 600, Dreamsilk: 200 }, store: all(30000) },
    moon_lantern:    { seg: 50, reqs: { obl_path: 2 }, cost: { Money: 6000000000, Gloomglass: 800, Dreamsilk: 350 }, power: 8000 },
    starbone_titan:  { seg: 60, reqs: { obl_path: 3 }, cost: { Money: 8000000000, Dreamsilk: 700, Starbone: 400 }, troops: 500 },
    // The Threshold
    void_quarry:     { reqs: { oblivion: 1 }, cost: { Money: 3000000000, Adamantite: 4000000 }, mult: 1.15, make: { Voidstone: 0.5 } },
    gloom_kiln:      { reqs: { oblivion: 1 }, cost: { Money: 3500000000, Voidstone: 120 }, mult: 1.15, make: { Gloomglass: 0.3 } },
    rift_vault:      { reqs: { oblivion: 1 }, cost: { Money: 2500000000, Voidstone: 200 }, mult: 1.14, store: all(1500) },
    lantern_camp:    { reqs: { oblivion: 1 }, cost: { Money: 2000000000, Voidstone: 150, Gloomglass: 50 }, mult: 1.15, house: 12 },
    tether_station:  { reqs: { oblivion: 1 }, cost: { Money: 3000000000, Voidstone: 180, Gloomglass: 80 }, mult: 1.16, power: 150 },
    // Ashen Wastes
    ash_dredge:      { reqs: { oblivion: 2 }, cost: { Money: 4000000000, Voidstone: 350, Gloomglass: 150 }, mult: 1.16, make: { Neutronium: 40, Orichalcum: 30 } },
    ash_watch:       { reqs: { oblivion: 2 }, cost: { Money: 4000000000, Voidstone: 400, Gloomglass: 200 }, mult: 1.17, troops: 10 },
    cinder_bank:     { reqs: { oblivion: 2 }, cost: { Voidstone: 500, Gloomglass: 250 }, mult: 1.16, money: 6000000000 },
    // The Hollow Sea
    dream_nets:      { reqs: { obl_path: 1 }, cost: { Money: 5000000000, Voidstone: 500, Gloomglass: 300 }, mult: 1.15, make: { Dreamsilk: 0.25 } },
    drift_harbor:    { reqs: { obl_path: 1 }, cost: { Money: 5000000000, Voidstone: 600, Dreamsilk: 100 }, mult: 1.16, house: 20 },
    tide_engine:     { reqs: { obl_path: 1 }, cost: { Money: 6000000000, Gloomglass: 450, Dreamsilk: 150 }, mult: 1.17, power: 300 },
    wreck_salvager:  { reqs: { obl_path: 1 }, cost: { Money: 5000000000, Voidstone: 700, Dreamsilk: 200 }, mult: 1.16, make: { Adamantite: 60, Stanene: 90 } },
    // The Glass Forest
    prism_grove:     { reqs: { obl_path: 2 }, cost: { Money: 7000000000, Voidstone: 900, Dreamsilk: 350 }, mult: 1.15, make: { Gloomglass: 0.6 } },
    glass_library:   { reqs: { obl_path: 2 }, cost: { Money: 8000000000, Gloomglass: 900, Dreamsilk: 400 }, mult: 1.17, know: 750000, omni: 400 },
    mirror_barracks: { reqs: { obl_path: 2 }, cost: { Money: 7000000000, Voidstone: 1000, Gloomglass: 800 }, mult: 1.17, troops: 20 },
    amber_cellar:    { reqs: { obl_path: 2 }, cost: { Money: 6000000000, Voidstone: 1200, Gloomglass: 700 }, mult: 1.15, store: all(4000) },
    // The Sleeping City
    bone_dig:        { reqs: { obl_path: 3 }, cost: { Money: 9000000000, Voidstone: 1500, Dreamsilk: 700 }, mult: 1.15, make: { Starbone: 0.2 } },
    dream_hostel:    { reqs: { obl_path: 3 }, cost: { Money: 9000000000, Dreamsilk: 900, Starbone: 150 }, mult: 1.16, house: 40 },
    lost_archive:    { reqs: { obl_path: 3 }, cost: { Money: 10000000000, Gloomglass: 1600, Starbone: 200 }, mult: 1.17, know: 2000000, omni: 800 },
    soul_well:       { reqs: { obl_path: 3 }, cost: { Money: 12000000000, Dreamsilk: 1000, Starbone: 300 }, mult: 1.2, make: { Soul_Gem: 0.004 } },
    // The Quiet Stair
    still_spring:    { reqs: { obl_path: 4 }, cost: { Money: 12000000000, Gloomglass: 2000, Starbone: 500 }, mult: 1.15, make: { Stillwater: 0.15 } },
    stair_lodge:     { reqs: { obl_path: 4 }, cost: { Money: 12000000000, Voidstone: 2500, Stillwater: 100 }, mult: 1.16, house: 60 },
    hush_reactor:    { reqs: { obl_path: 4 }, cost: { Money: 14000000000, Starbone: 700, Stillwater: 200 }, mult: 1.18, power: 1000 },
    night_market:    { reqs: { obl_path: 4 }, cost: { Dreamsilk: 1800, Starbone: 600, Stillwater: 120 }, mult: 1.17, money: 25000000000, make: { Money: 400000 } },
    // Heart of Oblivion
    heart_tap:       { reqs: { oblivion: 3, obl_path: 5 }, cost: { Money: 20000000000, Starbone: 1500, Stillwater: 600 }, mult: 1.18, make: { Voidstone: 1, Gloomglass: 0.8, Dreamsilk: 0.6, Starbone: 0.4, Stillwater: 0.3 } },
    last_harbor:     { reqs: { oblivion: 3, obl_path: 5 }, cost: { Money: 20000000000, Dreamsilk: 2500, Stillwater: 500 }, mult: 1.18, house: 80, troops: 30 }
};
export function obSec(k){ return obBuildings[k].s || 'eden'; }
function built(k){ let sec = global[obSec(k)], b = sec && sec[k]; return b && b.count > 0 ? b.count : 0; }
// how many are working: projects count once they are finished, powered buildings only while they have power
function count(k){
    let b = obBuildings[k], n = built(k);
    // the ocean is gone once the moon has hit the home planet
    if (b.reqs.ocean && global.race['orbit_decayed']){ return 0; }
    // the gate only works for you once the Leviathan behind it is beaten
    if (k === 'leviathan_gate' && !(global.race['ex_lev'] && global.race.ex_lev.won)){ return 0; }
    if (b.seg){ return n >= b.seg ? 1 : 0; }
    if (b.use && n){ return Math.min(n, global[obSec(k)][k].on || 0, p_on[k] || 0); }
    if (b.toggle && n){ return Math.min(n, global[obSec(k)][k].on || 0); }
    return n;
}
function tech(k){ return global.tech && global.tech[k] ? global.tech[k] : 0; }
// research and finished projects raise what a zone makes; shelter raises Oblivion housing, vaults raise its storage
export function obMakeMult(k){
    let z = obBuildings[k].zone;
    if (z === 'early'){ return 1; }
    if (z === 'ocean'){ return (1 + 0.5 * tech('ocean_tools')) * (count('leviathan_gate') ? 2 : 1) * (1 + (exHooks.permBonus('ocean') + exHooks.petBonus('ocean')) / 100) * (global.race.species === 'leviathan' ? 1.5 : 1); }
    if (z === 'hell'){ return (1 + 0.5 * tech('hell_tools')) * (count('black_forge') ? 2 : 1); }
    if (z === 'heaven' || z === 'gardens'){ return (1 + 0.5 * tech('heaven_tools')) * (count('world_tree') ? 2 : 1); }
    return 1 + 0.5 * tech('obl_tools');
}
// Seraphic Hymns, Void Harmonics and the alternative paths make everything a building does stronger
function strong(k){
    let b = obBuildings[k], r = global.race || {};
    if (b.seg || b.zone === 'early' || b.zone === 'ocean' || b.zone === 'hell' || b.zone === 'heaven'){ return 1; }
    if (b.zone === 'gardens'){ return (tech('garden_up') ? 1.5 : 1) * (r['pilgrim_path'] ? 2 : 1); }
    if (b.zone === 'abyss'){ return (tech('abyss_up') ? 1.5 : 1) * (r['abyssal_path'] ? 2 : 1); }
    return tech('obl_up') ? 1.5 : 1;
}
const isObl = k => !obBuildings[k].zone && !obBuildings[k].seg;
export function obStores(k){
    let out = {}, raw = obBuildings[k].store || {}, m = strong(k) * (isObl(k) && tech('obl_vaults') ? 2 : 1) * (isSea(k) ? seaPrestige('store') : 1);
    Object.keys(raw).forEach(function(r){ (r[0] === '@' ? groups[r.slice(1)] : [r]).forEach(x => { out[x] = Math.round(raw[r] * m); }); });
    return out;
}
// what a building makes now: its own things, and the ones on the side you have the research for
function makes(k){
    let b = obBuildings[k], out = Object.assign({}, b.make);
    Object.keys(b.bonus || {}).forEach(function(r){ if (tech(seaResources[r])){ out[r] = b.bonus[r]; } });
    return out;
}
// Prestige resources in the Deep Ocean, each with less and less effect the more you have (and a third in Bad Genes runs,
// like Phage storage). Plasmids use the game's own bonus, so runs that take it away take it away here too.
// Ordinary resources (Food, Iridium...) already get the normal production bonus.
function seaParts(kind){
    let have = k => global.prestige && global.prestige[k] ? global.prestige[k].count || 0 : 0;
    let log = (k, rate, size) => [loc(`resource_${k}_name`), rate * Math.log2(1 + have(k) / size) * (global.race['nerfed'] ? 1 / 3 : 1)];
    let list = {
        make: () => [[loc('resource_Plasmid_name'), exHooks.plasmids()[1] * 100], [loc('resource_AntiPlasmid_name'), (exHooks.plasmids()[0] - exHooks.plasmids()[1]) * 100], log('Harmony', 6, 1)],
        store: () => [log('Phage', 12, 25)],
        power: () => [log('Dark', 10, 1)]
    }[kind];
    return list ? list().filter(x => x[1] >= 0.1) : [];
}
function seaPrestige(kind){ return 1 + seaParts(kind).reduce((t, x) => t + x[1], 0) / 100; }
const isSea = k => obBuildings[k].reqs.ocean ? true : false;
const isSeaMaterial = r => groups.ocean.includes(r);
// what one working building gives
export function obValue(k, kind, res){
    let b = obBuildings[k];
    if (kind === 'make'){ return (makes(k)[res] || 0) * obMakeMult(k) * strong(k) * (isSeaMaterial(res) ? seaPrestige('make') : 1) * (k === 'tide_forge' ? 1 + obSum('forges') / 100 : 1); }
    if (kind === 'store'){ return obStores(k)[res] || 0; }
    let v = (b[kind] || 0) * strong(k) * (kind === 'house' && isObl(k) && tech('obl_shelter') ? 1.5 : 1);
    if (isSea(k) && (kind === 'power' || kind === 'money')){ v = Math.round(v * seaPrestige(kind === 'power' ? 'power' : 'store') * (k === 'tide_turbine' ? 1 + obSum('turbines') / 100 : 1)); }
    if (kind === 'tide'){ v = Math.round(v * obMakeMult(k) * seaPrestige('make')); }
    return ['house','troops','morale'].includes(kind) ? Math.round(v) : v;
}
// list of [building key, total] for one kind of effect
export function obList(kind, res){
    let out = [];
    Object.keys(obBuildings).forEach(function(k){
        if (!obBuildings[k][kind]){ return; }
        let n = count(k);
        if (!n){ return; }
        let v = obValue(k, kind, res);
        if (v){ out.push([k, v * n]); }
    });
    return out;
}
// what the Deep Ocean adds to the city's Libraries: [name, %]
export function obLibraries(){
    return [[loc('ex_sunken_library_title'), obSum('libs')], [loc('tech_ex_tablet_shelves'), tech('ocean_shelf') ? 50 : 0]].filter(x => x[1]);
}
export function obSum(kind){ return obList(kind).reduce((t, o) => t + o[1], 0); }
// The Pearl Diver Stations hold divers, and the divers do the work. seats: how many one station holds
const diverFinds = { Pearl: 0.05, Black_Coral: 0.02, Sea_Amber: 0.008 };
const jellyFind = 0.06;             // Moon Jelly: only from 4 days before a full moon to 4 days after it
function jellyTime(){ let m = global.city.calendar ? global.city.calendar.moon : 0, more = obSum('moon'); return m >= 10 - more && m <= 18 + more; }
function lanterns(){ return 1 + obSum('divers') / 100; }
const diverRoom = [1, 2, 3, 5];     // for each level of tech ocean_house
function stationRoom(){ return diverRoom[Math.min(tech('ocean_house'), diverRoom.length - 1)]; }
export function obStations(){ return built('pearl_diver'); }
export function obDiverRoom(){ return count('pearl_diver') * stationRoom(); }
// what one diver brings up every second
export function obDiverFinds(wiki){
    let out = {}, m = wiki ? 1 : obMakeMult('pearl_diver') * seaPrestige('make') * lanterns();
    Object.keys(diverFinds).forEach(function(r){ if (!diveResources[r] || (!wiki && tech('ocean_dive') >= diveResources[r])){ out[r] = diverFinds[r] * m; } });
    if (!wiki && tech('ocean_moon') && jellyTime()){ out.Moon_Jelly = jellyFind * m; }
    return out;
}
// shown on the Pearl Diver job
export function obDiverText(){
    let finds = obDiverFinds();
    let text = loc('ex13_diver_finds',[Object.keys(finds).map(r => `${num(finds[r])} ${global.resource[r] ? global.resource[r].name : loc(`resource_${r}_name`)}`).join(', ')]);
    if (tech('ocean_moon') && !finds.Moon_Jelly){ text += `. ${loc('ex13_diver_moon',[num(jellyFind * obMakeMult('pearl_diver') * seaPrestige('make') * lanterns())])}`; }
    return [text].concat((obSum('divers') ? [[loc('ex_glow_village_title'), obSum('divers')]] : []).concat(seaParts('make')).map(x => loc('ex15_sea_make',[x[0], +x[1].toFixed(1)]))).join('. ');
}
// buying a station fills every free place right away with workers from the default job
export function obHireDivers(){
    let d = global.civic['pearl_diver'], from = global.civic[global.civic.d_job];
    if (!d || !from || from === d){ return; }
    d.display = true;
    d.max = jobScale(global.space.pearl_diver.on * stationRoom());
    let n = Math.max(0, Math.min(d.max - d.workers, from.workers));
    d.workers += n; from.workers -= n;
    d.assigned = d.max;     // places nobody was free for are filled as soon as someone is
}
// The Ghost Ships come home once a day, all with the same cargo
const cargoes = ['Money','Titanium','Alloy','Polymer','Iridium','Adamantite','Infernite','Graphene','Stanene','Nano_Tube','Neutronium','Uranium'];
function obGhostShips(){
    let part = obSum('cargo');
    if (!part){ return; }
    let can = cargoes.filter(r => global.resource[r] && global.resource[r].display && global.resource[r].max > 0);
    if (!can.length){ return; }
    let pick = can[Math.floor(Math.random() * can.length)], o = global.resource[pick];
    let n = Math.round(o.max * Math.min(part, 25) / 100);
    o.amount = Math.max(o.amount, Math.min(o.max, o.amount + n));
    global.race['ex_cargo'] = [pick, n];
}
// once a day: the Moon Wells overflow at every full moon, and the Coral Banks pay interest
export function obOceanDaily(){
    obGhostShips();
    let moon = global.city.calendar ? global.city.calendar.moon : 0, tide = obSum('tide');
    if (moon === 14 && global.race['ex_moon'] !== 14 && tide){
        groups.ocean.forEach(function(r){
            let o = global.resource[r];
            if (o && o.display){ o.amount = Math.max(o.amount, Math.min(o.max, o.amount + tide)); }
        });
    }
    global.race['ex_moon'] = moon;
    let pay = obSum('interest'), money = global.resource.Money;
    if (pay && money){ money.amount = Math.max(money.amount, Math.min(money.max, money.amount + Math.round(money.amount * pay / 100))); }
}
// the parts of the Deep Ocean, by how far down you need to be
export const obSectors = ['shelf','trench','city','lair'];
export function obSector(k){ let r = obBuildings[k].reqs; return r.ocean_lev ? 'lair' : obSectors[r.ocean - 1]; }
// buildings that make something: [key, how many work, { made }, { used up }]
export function obMakers(){
    return Object.keys(obBuildings).filter(k => Object.keys(makes(k)).length && count(k)).map(function(k){
        let made = {};
        Object.keys(makes(k)).forEach(r => { made[r] = obValue(k, 'make', r); });
        return [k, count(k), made, obBuildings[k].burn || {}];
    });
}
export function obStored(){
    let set = {};
    Object.keys(obBuildings).forEach(function(k){ if (obBuildings[k].store && count(k)){ Object.keys(obStores(k)).forEach(r => { set[r] = true; }); } });
    exMaterials.forEach(r => { set[r] = true; });
    return Object.keys(set);
}
export function obBaseStore(res){
    if (oceanResources[res] || diveResources[res] || seaResources[res]){ return tech('ocean') >= 2 ? Math.round(2000 * seaPrestige('store')) : 0; }
    if (hellResources[res]){ return tech('hell_march') ? baseStore : 0; }
    if (edenResources.hasOwnProperty(res)){ return tech('gardens') ? baseStore : 0; }
    return obResources.hasOwnProperty(res) && tech('oblivion') ? baseStore : 0;
}
// show each resource once you reach the part of the road it belongs to (or find some in the Abyss)
export function obReveal(){
    let show = (list, open, at) => { if (open){ Object.keys(list).forEach(function(r){
        let o = global.resource[r];
        if (o && !o.display && (at >= list[r] || o.amount > 0)){ o.display = true; }
    }); } };
    show(obResources, tech('oblivion'), tech('obl_path'));
    show(oceanResources, tech('ocean'), tech('ocean'));
    show(diveResources, tech('ocean_dive'), tech('ocean_dive'));
    Object.keys(seaResources).forEach(r => show({ [r]: 1 }, tech(seaResources[r]), 1));
    show(hellResources, tech('hell_march'), tech('hell_march'));
    show(edenResources, tech('gardens'), tech('heaven'));
}
function num(v){ return v >= 1000 ? Math.round(v).toLocaleString() : (v < 0.001 && v > 0 ? v.toFixed(5) : +v.toFixed(v < 0.1 ? 4 : 3)); }
export function obEffect(k, wiki){
    let b = obBuildings[k], out = '';
    let line = (t, c) => { out += `<div${c ? ` class="${c}"` : ''}>${t}</div>`; };
    let name = r => global.resource[r] ? global.resource[r].name : loc(`resource_${r}_name`);
    let val = (kind, r) => wiki ? (kind === 'make' ? (b.make || {})[r] || b.bonus[r] : b[kind]) : obValue(k, kind, r);
    Object.keys(wiki ? Object.assign({}, b.make, b.bonus) : makes(k)).forEach(r => line(loc('gain',[num(val('make', r)), name(r)])));
    if (b.store){
        let st = obStores(k), raw = Object.keys(b.store);
        raw.forEach(function(r){
            if (r[0] === '@'){ line(loc(`ex5_stores_${r.slice(1)}`,[num(st[groups[r.slice(1)][0]])])); }
            else { line(loc('plus_max_resource',[num(st[r]), name(r)])); }
        });
    }
    if (b.seats){
        line(loc('plus_max_resource',[jobScale(wiki ? b.seats : stationRoom()), loc('job_pearl_diver')]));
    }
    if (b.house){ line(loc('plus_max_citizens',[val('house')])); }
    if (b.troops){ line(loc('plus_max_soldiers',[val('troops')])); }
    if (b.morale){ line(loc('ex_bonus_morale',[val('morale')])); }
    if (b.power){ line(loc('space_dwarf_reactor_effect1',[num(val('power'))])); }
    if (b.know){ line(loc('plus_max_resource',[num(val('know')), name('Knowledge')])); }
    if (b.libs){ line(loc('ex14_libs',[num(val('libs'))])); }
    if (b.omni){ line(loc('plus_max_resource',[num(val('omni')), name('Omniscience')])); }
    if (b.divers){ line(loc('ex16_divers',[val('divers')])); }
    if (b.moon){ line(loc('ex16_moon',[val('moon')])); }
    if (b.forges){ line(loc('ex16_forges',[val('forges')])); }
    if (b.tide){ line(loc('ex17_tide',[num(val('tide'))])); }
    if (b.turbines){ line(loc('ex17_turbines',[val('turbines')])); }
    if (b.genes){ line(loc('ex17_genes',[val('genes')])); }
    if (b.interest){ line(loc('ex17_interest',[val('interest')])); }
    if (b.luck){ line(loc('ex17_luck',[val('luck')])); }
    if (k === 'tide_turbine' && !wiki && obSum('turbines')){ line(`${loc('ex_maelstrom_title')}: ${loc('ex17_turbines',[obSum('turbines')])}`, 'has-text-advanced'); }
    if (b.craft){ line(loc('ex16_craft',[val('craft')])); }
    if (b.trade){ line(loc('city_trade_effect',[val('trade')])); }
    if (b.cargo){
        line(loc('ex16_cargo',[val('cargo')]));
        let last = !wiki && global.race['ex_cargo'];
        if (last && global.resource[last[0]]){ line(loc('ex16_cargo_last',[num(last[1]), name(last[0])]), 'has-text-advanced'); }
    }
    if (k === 'tide_forge' && !wiki && obSum('forges')){ line(`${loc('ex_tide_fort_title')}: ${loc('ex16_forges',[obSum('forges')])}`, 'has-text-advanced'); }
    if (b.money){ line(loc('ex5_money',[num(val('money'))])); }
    if (b.boost){ line(loc(`ex5_boost_${b.boost}`)); }
    if (!wiki && isSea(k)){
        let seaMade = Object.keys(makes(k)).some(isSeaMaterial);
        [['make', seaMade || b.tide], ['store', b.store || b.money], ['power', b.power]].forEach(function(t){
            if (t[1]){ seaParts(t[0]).forEach(x => line(loc(`ex15_sea_${t[0]}`,[x[0], +x[1].toFixed(1)]), 'has-text-advanced')); }
        });
    }
    let need = [];
    Object.keys(b.burn || {}).forEach(r => need.push(loc('ex5_burn',[b.burn[r], name(r)])));
    if (b.use){ need.push(loc('minus_power',[powerCostMod(b.use)])); }
    if (need.length){ line(need.join(', '), 'has-text-caution'); }
    return out;
}

// ------------------------------------------------------------------ the Abyss brings materials home
// deeper floors give more, and each depth adds a new material
export function obAbyssLoot(floor, depth){
    let big = floor % 25 === 0 ? 10 : (floor % 10 === 0 ? 4 : (floor % 5 === 0 ? 2 : 1));
    let got = [];
    Object.keys(obResources).forEach(function(r, i){
        let o = global.resource[r];
        if (!o || depth < i){ return; }
        let n = Math.round((40 - i * 6) * (1 + (depth - i) * 0.6) * big);
        let before = o.amount;
        o.amount = Math.min(Math.max(o.max, o.amount), o.amount + n);
        let add = Math.round(o.amount - before);
        if (add > 0){ got.push(`${add.toLocaleString()} ${o.name}`); }
    });
    return got.join(', ');
}

// ------------------------------------------------------------------ the accident
// Nobody meant to end anything: the Homeward Engine was built to bring the lost home.
export function obAccident(done){
    if (document.getElementById('exAccident')){ return; }
    let box = $(`<div id="exAccident" class="modal is-active" role="dialog" aria-live="polite" style="z-index:9999"><div class="modal-background"></div><div class="animation-content modal-content"><div class="modalBox"><p class="has-text-warning modalTitle">${loc('ex_doom_engine_title')}</p><div class="modalBody"><div class="ex-lines"></div><button class="button"></button></div></div></div></div>`);
    $('body').append(box);
    let text = box.find('.ex-lines')[0], btn = box.find('button')[0];
    let i = 0, last = 7, timer = null;
    function next(){
        clearTimeout(timer);
        if (i >= last){ btn.disabled = true; done(); return; }
        i++;
        let p = document.createElement('div');
        p.textContent = loc(`ex5_accident_${i}`);
        p.className = i > 2 ? 'has-text-danger' : 'has-text-advanced';
        p.style.marginBottom = '.5rem';
        text.appendChild(p);
        btn.textContent = loc(i >= last ? 'ex5_accident_end' : 'ex5_accident_next');
        if (i < last){ timer = setTimeout(next, 3500); }
    }
    btn.onclick = next;
    next();
    btn.focus();
}
