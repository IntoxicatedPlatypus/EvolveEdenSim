import { ArmyRating, TraitSelect, AstroMod, GetStarSign, Rand, PopFactor, RankUp, RankDown, Ambush, Raid, FortressDetection, ArmourRating, Siege } from './functions.js';

var gParams = {};

function InitStats(params) {
    return {
        outputStr: "",
        ticks: 0,
        totalPreFightThreat: 0,
        minPreFightThreat: params.threat,
        maxPreFightThreat: params.threat,
        totalPostFightThreat: 0,
        minPostFightThreat: params.threat,
        maxPostFightThreat: params.threat,
        totalLanders: 0,
        minLanders: params.landers,
        tritonWars: 0,
        soldiersTrained: 0,
        soldiersKilled: 0,
        soldiersRevived: 0,
        totalWounded: 0,
        maxWounded: 0,
        totalHurt: 0,
        maxHurt: 0,
        totalGarrison: 0,
        minGarrison: params.garrison,
        kills: 0,
        mercCosts: 0,
        mercsHired: 0,
        maxMercPrice: 0,
        minMoney: params.moneyCap,
        rainy: 0,
        wet: 0,
        failures: 0,
        minFailureTicks: params.hours * 3600 * 1000 * 2,
        failureTicks: 0
    };
}

/* Update strings in the UI based on info response from worker
    e.data {
        fortressRating          - Fortress combat rating
        patrolRating            - Normal patrol combat rating
        patrolRatingDroids      - Droid-augmented patrol combat rating
        trainingTime            - Soldier training time in ticks per soldier
        forgeSoldiers           - Number of soldiers required to run the Soul Forge
    }
*/
function UpdateUIStrings() {
    let ratingStr = "";
    if (gParams.cautious) {
        ratingStr += "~ ";
    }
    if (gParams.hivemind) {
        let ratingA = ArmyRating(gParams, PopFactor(gParams));
        let ratingR = ArmyRating(gParams, PopFactor(gParams) * 50);
        let ratingS = ArmyRating(gParams, PopFactor(gParams) * 100);

        $('#soldierRatingText').html("Soldier Rating (Ambush / Raid / Siege)");
        ratingStr += Math.round(ratingA * 1000) / 1000;
        ratingStr += " / ";
        ratingStr += Math.round(ratingR / 50 * 1000) / 1000;
        ratingStr += " / ";
        ratingStr += Math.round(ratingS / 100 * 1000) / 1000;
    }
    else {
        let rating = ArmyRating(gParams, PopFactor(gParams));

        $('#soldierRatingText').html("Soldier Rating");
        ratingStr += Math.round(rating);
    }

    $('#soldierRating').html(ratingStr);

    let armour = ArmourRating(gParams, 0);
    $('#soldierArmour').html((armour.high + armour.low) / 2);

    $('#fortressDetection').html(FortressDetection(gParams));


    let ambush = Ambush(gParams);

    $('#ambushS').html((ambush.successChance * 100).toFixed(1) + '% / ~');
    $('#ambushD').html(ambush.deaths.toFixed(2));
    $('#ambushP').html((ambush.deathsPercentage * 100).toFixed(1) + '%');
    $('#ambushA').html(ambush.expectedAttacks.toFixed(2));
    $('#ambushT').html(ambush.expectedDeaths.toFixed(2));


    let raid = Raid(gParams);

    $('#raidS').html((raid.successChance * 100).toFixed(1) + '% / ' + (raid.damage).toFixed(3));
    $('#raidD').html(raid.deaths.toFixed(2));
    $('#raidP').html((raid.deathsPercentage * 100).toFixed(1) + '%');
    $('#raidA').html(raid.expectedAttacks.toFixed(2));
    $('#raidT').html(raid.expectedDeaths.toFixed(2));


    let siege = Siege(gParams);

    $('#siegeS').html((siege.successChance * 100).toFixed(1) + '% / ' + (siege.damage).toFixed(3));
    $('#siegeD').html(siege.deaths.toFixed(2));
    $('#siegeP').html((siege.deathsPercentage * 100).toFixed(1) + '%');
    $('#siegeA').html(siege.expectedAttacks.toFixed(2));
    $('#siegeT').html(siege.expectedDeaths.toFixed(2));
}

function OnChange() {

    GetParams();
    console.log(gParams);

    UpdateUIStrings();

    /* Show eldritch things only when needed */
    let eldritch = gParams.unfathomable > 0 || gParams.psychic > 0 || gParams.ocularPower > 0;
    if (eldritch) {
        $('#hEldritch').parent()[0].hidden = false;
        $('#cEldritch')[0].hidden = false;
    } else {
        $('#hEldritch').parent()[0].hidden = true;
        $('#cEldritch')[0].hidden = true;
    }

    /* Manage collapsers */
    $('.collapser-icon').each(function (index, element) {
        var el = $(element);
        if (!eldritch && el[0].id == 'hEldritchStatus') {
            /* Skip */
        } else {
            let content = $(el.parent().data("target"));
            if (el.text() == "+") {
                content.hide(100);
            } else {
                content.show(100);
            }
        }
    });

    /* Save params to localStorage */
    window.localStorage.setItem('hellSimParams', JSON.stringify(gParams));
}

/* Pull parameter values from the form */
function GetParams() {
    gParams = {};

    let empowered = $('#empowered')[0].value;
    let min, max;
    switch (empowered) {
        default:
        case "0":
            min = 99;
            max = -99;
            break;
        case "0.1":
            min = -1;
            max = 2;
            break;
        case "0.25":
            min = -2;
            max = 3;
            break;
        case "0.5":
            min = -3;
            max = 4;
            break;
        case "1":
            min = -4;
            max = 6;
            break;
        case "2":
            min = -6;
            max = 9;
            break;
        case "3":
            min = -8;
            max = 12;
            break;
        case "4":
            min = -99;
            max = 99;
            break;
    }

    $('.hell-sim-param').each(function (index, element) {
        var el = $(element);
        var id = el.attr('id');

        if (el.attr('type') == "checkbox") {
            if (jQuery(el).is(":checked")) {
                gParams[id] = true;
            } else {
                gParams[id] = false;
            }
        } else if (el.val() == "true") {
            gParams[id] = true;
        } else if (el.val() == "false") {
            gParams[id] = false;
        } else if (!isNaN(el.val())) {
            gParams[id] = Number(el.val());
        } else {
            gParams[id] = el.val();
        }

        if (el.attr('gene_value') && id !== "empowered") {
            const cost = Number(el.attr('gene_value'));
            if (cost >= min && cost <= max) {
                let val = RankUp(gParams[id]);
                gParams[id] = val;
            }
        }
    });

    $('.collapser-icon').each(function (index, element) {
        var el = $(element);
        var id = el.attr('id');
        gParams[id] = el.text();
    });
}

/* Fill parameter values back to the form */
function SetParams() {
    for (const key of Object.keys(gParams)) {
        let id = "#" + key;
        let el = $(id);
        if (el.length && gParams[key] != null) {
            if (el.attr('type') == "checkbox") {
                el[0].checked = gParams[key];
            } else if (el.hasClass('collapser-icon')) {
                el.text(gParams[key].toString());
            } else if (el.prop('tagName') === "SELECT" && el.parents('#cTraits').length && typeof (gParams[key]) === "boolean") {
                /* convert data from before trait ranks */
                el.val(gParams[key] ? 1 : 0);
            } else {
                el.val(gParams[key].toString());
            }
        }
    }

    let empowered = $('#empowered')[0].value;
    let min, max;
    switch (empowered) {
        default:
        case "0":
            min = 99;
            max = -99;
            break;
        case "0.1":
            min = -1;
            max = 2;
            break;
        case "0.25":
            min = -2;
            max = 3;
            break;
        case "0.5":
            min = -3;
            max = 4;
            break;
        case "1":
            min = -4;
            max = 6;
            break;
        case "2":
            min = -6;
            max = 9;
            break;
        case "3":
            min = -8;
            max = 12;
            break;
        case "4":
            min = -99;
            max = 99;
            break;
    }

    for (const key of Object.keys(gParams)) {
        let id = "#" + key;
        let el = $(id);
        if (el.attr('gene_value') && key !== "empowered") {
            const cost = Number(el.attr('gene_value'));
            if (cost >= min && cost <= max) {
                let val = RankDown(gParams[key]);
                el.val(val.toString());
            }
        }
    }
}

function ImportSave() {
    if ($('#saveString').val().length > 0) {
        let saveState = JSON.parse(LZString.decompressFromBase64($('#saveString').val()));
        if (saveState && 'evolution' in saveState && 'settings' in saveState && 'stats' in saveState && 'plasmid' in saveState.stats) {
            ConvertSave(saveState);
            $('#result').val("Import successful!\n");
        } else {
            $('#result').val("Invalid save string\n");
        }
    } else {
        $('#result').val("Import requires save string\n");
    }
}

function ParseFathom(save, race) {
    if (save.city['surfaceDwellers']) {
        let idx = save.city.surfaceDwellers.indexOf(race);
        if (idx >= 0) {
            return save.city.captive_housing['race' + idx];
        }
    }
    return 0;
}

function ConvertSave(save) {
    /* Fill form fields based on Evolve save data */
    $('#universe')[0].value = save.race.universe;
    $('#dark_energy')[0].value = save.prestige && save.prestige.Dark.count || 0;
    $('#harmony')[0].value = save.prestige && save.prestige.Harmony.count || 0;
    $('#evil_lemon')[0].value = save.stats.achieve['extinct_sludge'] && save.stats.achieve.extinct_sludge['e'] || 0;
    $('#biome')[0].value = save.city.biome;

    $('#witch_hunter')[0].checked = save.race['witch_hunter'] ? true : false;
    $('#rage')[0].checked = save.city['ptrait'] && save.city.ptrait.includes('rage') ? true : false;
    $('#rejuvenated')[0].checked = save.race['rejuvenated'] ? true : false;
    $('#bureaucratic_efficiency')[0].checked = save['genes'] && save.genes['governor'] && save.genes.governor >= 3 ? true : false;

    $('#apexPredator')[0].value = save.race['apex_predator'] || 0;
    $('#astrologer')[0].value = save.race['astrologer'] || 0;
    $('#armored')[0].value = save.race['armored'] || 0;
    $('#cannibal')[0].value = save.race['cannibalize'] || 0;
    $('#chameleon')[0].value = save.race['chameleon'] || 0;
    $('#claws')[0].value = save.race['claws'] || 0;
    $('#elemental')[0].value = save.race['elemental'] || 0;
    $('#empowered')[0].value = save.race['empowered'] || 0;
    $('#fiery')[0].value = save.race['fiery'] || 0;
    $('#grenadier')[0].value = save.race['grenadier'] || 0;
    $('#highPop')[0].value = save.race['high_pop'] || 0;
    $('#hivemind')[0].value = save.race['hivemind'] || 0;
    $('#ocularPower')[0].value = save.race['ocular_power'] || 0;
    $('#ooze')[0].value = save.race['ooze'] || 0;
    $('#parasite')[0].value = save.race['parasite'] || 0;
    $('#pathetic')[0].value = save.race['pathetic'] || 0;
    $('#psychic')[0].value = save.race['psychic'] || 0;
    $('#puny')[0].value = save.race['puny'] || 0;
    $('#scales')[0].value = save.race['scales'] || 0;
    $('#sniper')[0].value = save.race['sniper'] || 0;
    $('#sticky')[0].value = save.race['sticky'] || 0;
    $('#swift')[0].value = save.race['swift'] || 0;
    $('#tusk')[0].value = save.race['tusk'] || 0;
    $('#unfavored')[0].value = save.race['unfavored'] || 0;

    $('#nightmare')[0].value = save.stats.achieve['nightmare'] && save.stats.achieve.nightmare['mg'] || 0;
    $('#torturers')[0].value = save.civic['torturer'] && save.civic['torturer'].assigned || 0;
    $('#channel_assault')[0].value = save.race['psychicPowers'] && save.race.psychicPowers['channel'] && save.race.psychicPowers.channel['assault'] || 0;

    $('#ocular_disintegration')[0].checked = save.race['ocularPowerConfig'] && save.race.ocularPowerConfig['d'] ? true : false;

    $('#antid_thralls')[0].value = ParseFathom(save, 'antid');
    $('#balorg_thralls')[0].value = ParseFathom(save, 'balorg');
    $('#centaur_thralls')[0].value = ParseFathom(save, 'centaur');
    $('#mantis_thralls')[0].value = ParseFathom(save, 'mantis');
    $('#pinguicula_thralls')[0].value = ParseFathom(save, 'pinguicula');
    $('#scorpid_thralls')[0].value = ParseFathom(save, 'scorpid');
    $('#sharkin_thralls')[0].value = ParseFathom(save, 'sharkin');

    $('#zealotry')[0].checked = save.tech['fanaticism'] && save.tech['fanaticism'] >= 4 ? true : false;
    $('#astroWish')[0].checked = save.race['wishStats'] && save.race.wishStats['astro'] ? true : false;

    $('#weaponTech')[0].value = save.tech['military'] ? (save.tech['military'] >= 5 ? save.tech['military'] - 1 : save.tech['military']) : 0;
    $('#armorTech')[0].value = save.tech['armor'] || 0;
    $('#tactical')[0].value = save.race['tactical'] || 0;
    $('#temples')[0].value = save.city.temple ? save.city.temple.count : 0;
    $('#authority')[0].value = save.resource['Authority'] && save.resource['Authority'].amount || 0;
    let gov = save.civic.govern.type;
    $('#government')[0].value = (gov === 'autocracy' || gov === 'democracy') ? gov : 'other';
    let govr = save.race['governor'] && save.race.governor['g'] ? save.race.governor.g.bg : 'other';
    $('#governor')[0].value = (govr === 'bureaucrat' || govr === 'soldier') ? govr : 'other';

    $('#warRitual')[0].value = save.race['casting'] ? save.race.casting.army : 0;

    $('#camoTech')[0].value = save.tech['camouflage'] ? Math.min(save.tech.camouflage * 10, 30) : 0;
    $('#bunkers')[0].value = save.eden?.bunker?.on ?? 0;

    OnChange();
}

function GroupRow(containerQuery, rowQuery) {
    let row = $(rowQuery);
    let cols = row.children();
    let newRow = row;
    let i = Math.min(5, cols.length);
    for (; i < cols.length; i++) {
        if (i % 5 == 0) {
            newRow = $('<div>').prop({ className: 'form-row' });
            $(containerQuery).append(newRow);
        }
        newRow.append(cols[i]);
    }
    while (i % 5 != 0) {
        newRow.append('<div class="form-group col-sm"></div>');
        i++;
    }
}

$(document).ready(function () {
    GroupRow("#cTraits", "#traitsRow");
    GroupRow("#cEldritch", "#thrallsRow");
    $('#cTraits')[0].hidden = false;

    $('#paramsForm').submit(function (event) {
        event.preventDefault();
        Simulate();
    });

    $('#importForm').submit(function (event) {
        event.preventDefault();
        ImportSave();
    });

    $('input').on('change', function () {
        OnChange();
    });
    $('select').on('change', function () {
        OnChange();
    });

    $('.collapser').mousedown(function (e) { e.preventDefault(); });
    $('.collapser').click(function () {
        let icon = $(this).children().first();
        if (icon.text() == "+") { // Currently collapsed
            icon.text("-");
        } else {
            icon.text("+");
        }
        OnChange();
    });

    /* Load params from localStorage */
    let paramStr = window.localStorage.getItem('hellSimParams') || false;
    if (paramStr) {
        gParams = JSON.parse(paramStr);
        SetParams();
    }

    OnChange();

    console.log("Ready");
    $('#result').val("Ready\n");
});

