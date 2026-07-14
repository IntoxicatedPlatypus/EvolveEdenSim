export function HealRate(params) {
    var healed = 1;

    if (params.regenerative) {
        healed = TraitSelect(params.regenerative, 1, 2, 3, 4, 5, 6, 7);
    }

    var healCredits = params.hospitals;
    if (params.artifical && !params.orbit_decayed) {
        healCredits = params.bootCamps;
    }
    if (params.rejuvenated && params.lamentis) {
        healCredits += params.lamentis;
    }
    if (params.astrology == "cancer" || (params.astrology == "current" && GetStarSign() == "cancer")) {
        healCredits = Math.max(0, healCredits + Math.round((params.astroWish ? 8 : 5) * AstroMod(params)));
    }
    if (params.bacTanks) {
        if (params.advMedkits)
            healCredits *= 3;
        else
            healCredits *= 2;
    }
    healCredits += params.fibroblast * 2;
    if (params.cannibal) {
        if (healCredits >= 20) {
            healCredits *= TraitSelect(params.cannibal, 1.06, 1.08, 1.1, 1.15, 1.2, 1.22, 1.24);
        } else {
            healCredits += Math.floor(TraitSelect(params.cannibal, 1.2, 1.6, 2, 3, 4, 4.4, 4.8));
        }
        healCredits += 3;
    }
    if (params.mantis_thralls) {
        if (healCredits >= 20) {
            healCredits *= 1 + 0.15 * Fathom(params, params.mantis_thralls);
        } else {
            healCredits += Math.floor(3 * Fathom(params, params.mantis_thralls));
        }
    }
    if (params.highPop) {
        healCredits *= TraitSelect(params.HighPop, 1.2, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5);
    }
    if (params.governor == "soldier") {
        if (params.bureaucratic_efficiency)
            healCredits *= 1.5;
        else
            healCredits *= 1.4;
    }
    if (params.troll_thralls) {
        healCredits += Math.round(20 * 4 * Fathom(params, params.troll_thralls));
    }
    healCredits = Math.round(healCredits);

    var healCost = 20;
    if (params.slowRegen) {
        healCost *= TraitSelect(params.slowRegen, 1.45, 1.4, 1.35, 1.25, 1.2, 1.15, 1.12);
    }
    healed += healCredits / healCost;

    return healed;
}

export function TickLength(params) {
    return 250 * SpeedMod(params);
}

export function SpeedMod(params) {
    let speed = 1;
    if (params.hyper) {
        speed *= TraitSelect(params.hyper, 0.99, 0.98, 0.97, 0.95, 0.94, 0.93, 0.92);
    }
    if (params.slow) {
        speed *= TraitSelect(params.slow, 1.14, 1.13, 1.12, 1.1, 1.08, 1.06, 1.05);
    }
    return speed;
}

/* Returns soldier training rate in progress points (%) per tick */
export function TrainingRate(params) {
    var bootCampBonus;

    bootCampBonus = params.vrTraining == true ? 0.08 : 0.05;
    bootCampBonus += params.bloodLust * 0.002;
    if (params.governor == "soldier") {
        bootCampBonus *= params.bureaucratic_efficiency ? 1.3 : 1.25;
    }

    /* Rate is calculated in percentage points per second */
    let rate = 2.5;
    if (params.highPop) {
        rate *= TraitSelect(params.highPop, 1.2, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5);
    }
    if (params.diverse) {
        rate /= TraitSelect(params.diverse, 1.4, 1.35, 1.3, 1.25, 1.2, 1.15, 1.12);
    }
    if (params.bootCamps) {
        rate *= 1 + params.bootCamps * TrainingBonus(params.vrTraining ? 0.08 : 0.05, params);
    }
    if (params.beast) {
        rate *= TraitSelect(params.beast, 1.03, 1.04, 1.05, 1.1, 1.15, 1.2, 1.25);
    }
    if (params.brute) {
        rate += TraitSelect(params.brute, 1, 1.25, 1.5, 2.5, 3, 3.5, 3.75);
    }
    if (params.orc_thralls) {
        rate += 2.5 * Fathom(params, params.orc_thralls);
    }
    /* Convert to progress per tick (as does the game) */
    rate *= 0.25;

    return rate;
}

function TrainingBonus(value, params) {
    value += params.bloodLust * 0.002;
    if (params.governor == "soldier") {
        value *= params.bureaucratic_efficiency ? 1.3 : 1.25;
    }
    return value;
}

export function ArmyRating(params, sim, size, wound) {
    var wounded = 0;

    if (wound != undefined) {
        wounded = wound;
    }

    if (size === undefined) {
        size = SoldierRequirement(params);
    }
    var rating = size;

    if (params.rhinoRage || (params.unfathomable && params.rhinotaur_thralls)) {
        if (params.rhinoRage) {
            rating += wounded * TraitSelect(params.rhinoRage, 0.1, 0.2, 0.3, 0.5, 0.6, 0.65, 0.7);
        }
        if (params.rhinotaur_thralls) {
            rating += wounded * (0.5 * Fathom(params, params.rhinotaur_thralls));
        }
    } else {
        rating -= wounded / 2;
    }

    /* Game code subtracts 1 for tech >= 5 to skip bunk beds.  Here that gets skipped in the HTML selection values themselves */
    let weaponTech = params.weaponTech;

    if (weaponTech > 1) {
        /* Sniper bonus doesn't apply to the base value of 1 or the Cyborg Soldiers upgrade */
        weaponTech -= params.weaponTech >= 10 ? 2 : 1;
        if (params.sniper) {
            weaponTech *= 1 + weaponTech * TraitSelect(params.sniper, 0.03, 0.04, 0.06, 0.08, 0.09, 0.1, 0.11);
        }
        if (params.centaur_thralls) {
            weaponTech *= 1 + weaponTech * 0.08 * Fathom(params, params.centaur_thralls);
        }
        weaponTech += params.weaponTech >= 10 ? 2 : 1;
    }

    rating *= weaponTech;

    rating *= 1 + (params.tactical * 0.05);
    if (params.zealotry) {
        rating *= 1 + (params.temples * 0.01);
    }
    if (sim && params.rhinoRage) {
        let rageBonus = TraitSelect(params.rhinoRage, 0.002, 0.0025, 0.005, 0.01, 0.0125, 0.014, 0.015);
        rating *= 1 + (rageBonus * sim.wounded);
    }
    if (sim && params.rhinotaur_thralls) {
        rating *= 1 + 0.01 * Fathom(params, params.rhinotaur_thralls) * sim.wounded;
    }
    if (params.puny) {
        rating *= TraitSelect(params.puny, 0.8, 0.82, 0.85, 0.9, 0.94, 0.96, 0.97);
    }
    if (params.claws) {
        rating *= TraitSelect(params.claws, 1.05, 1.08, 1.12, 1.25, 1.32, 1.35, 1.38);
    }
    if (params.scorpid_thralls) {
        rating *= 1 + 0.25 * Fathom(params, params.scorpid_thralls);
    }
    if (params.chameleon) {
        rating *= TraitSelect(params.chameleon, 1.03, 1.05, 1.1, 1.2, 1.25, 1.3, 1.35);
    }
    if (params.cautious && sim && sim.weather == 0) {
        /* Note: old simplified weather was Rand(0, 1000) < 216 */
        rating *= TraitSelect(params.cautious, 0.84, 0.86, 0.88, 0.9, 0.92, 0.94, 0.96);
    }

    if (params.apexPredator) {
        rating *= TraitSelect(params.apexPredator, 1.1, 1.15, 1.2, 1.3, 1.4, 1.45, 1.5);
    }
    if (params.sharkin_thralls) {
        rating *= 1 + 0.3 * Fathom(params, params.sharkin_thralls);
    }
    if (params.swift) {
        rating *= TraitSelect(params.swift, 1.2, 1.35, 1.55, 1.75, 1.85, 1.9, 1.92);
    }
    if (params.fiery) {
        rating *= TraitSelect(params.fiery, 1.2, 1.3, 1.4, 1.65, 1.7, 1.72, 1.74);
    }
    if (params.balorg_thralls) {
        rating *= 1 + 0.65 * Fathom(params, params.balorg_thralls);
    }
    if (params.sticky) {
        rating *= TraitSelect(params.sticky, 1.03, 1.05, 1.08, 1.15, 1.18, 1.2, 1.22);
    }
    if (params.pinguicula_thralls) {
        rating *= 1 + 0.15 * Fathom(params, params.pinguicula_thralls);
    }
    if (params.pathetic) {
        rating *= TraitSelect(params.pathetic, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.88);
    }
    if (params.holy) {
        rating *= TraitSelect(params.holy, 1.2, 1.25, 1.3, 1.5, 1.6, 1.65, 1.7);
    }
    if (params.unicorn_thralls) {
        rating *= 1 + 0.5 * Fathom(params, params.unicorn_thralls);
    }
    if (params.banana) {
        rating *= 0.8;
    }
    if (params.astrology == "aries") {
        rating *= 1 + Math.round((params.astroWish ? 12 : 10) * AstroMod(params)) / 100;
    }
    if (params.governor == "soldier") {
        rating *= params.bureaucratic_efficiency ? 1.3 : 1.25;
    }
    if (params.rage) {
        rating *= 1.05;
    }
    if (params.elemental) {
        rating *= TraitSelect(params.elemental, 1.01, 1.02, 1.04, 1.06, 1.08, 1.1, 1.2);
    }
    if (params.ocularPower && params.ocular_disintegration) {
        rating *= TraitSelect(params.ocularPower, 1.05, 1.125, 1.25, 1.375, 1.5, 1.625, 1.75);
    }
    if (params.psychic) {
        let boost = 0;
        if (params.channel_assault) {
            boost += +(TraitSelect(params.psychic, 15, 20, 30, 40, 50, 60, 65) / 50000 * params.nightmare * params.channel_assault).toFixed(3);
        }
        rating *= 1 + boost;
    }
    if (params.tusk) {
        let moisture = 0;
        switch (params.biome) {
            case 'oceanic':
            case 'swamp':
                moisture = 30;
                break;
            case 'eden':
            case 'forest':
            case 'grassland':
            case 'savanna':
                moisture = 20;
                break;
            case 'tundra':
            case 'taiga':
                moisture = 10;
                break;
            default:
                break;
        }
        if (sim && sim.weather == 0 && sim.temp > 0) {
            moisture += 10;
        }
        rating *= 1 + Math.round(moisture * TraitSelect(params.tusk, 0.4, 0.5, 0.75, 1, 1.2, 1.4, 1.6)) / 100 / 2;
    }
    if (params.grenadier) {
        rating *= TraitSelect(params.grenadier, 2, 2.1, 2.25, 2.5, 2.75, 3, 3.25);
    }
    if (params.rejuvenated) {
        rating *= 1.05;
    }
    if (params.government == "autocracy") {
        let bonus = (params.governor == "bureaucrat") ? 40 : 35;
        if (params.bureaucratic_efficiency) {
            bonus += (params.governor == "bureaucrat") ? 10 : 5;
        }
        rating *= 1 + bonus / 100;
    }
    if (params.universe == "evil") {
        if (params.authority > 100) {
            let dark = params.dark_energy;
            if (params.harmony > 0) {
                dark *= 1 + params.harmony * 0.01;
            }
            if (params.evil_lemon) {
                dark *= 1 + params.evil_lemon * 0.03;
            }
            let boost = (params.authority - 100) / params.authority * 0.75;
            boost *= 1 + ((Math.log2(10 + dark) - 3.321928094887362) / 10);
            rating *= 1 + boost;
        } else {
            rating *= params.authority / 100;
        }
    }

    rating = Math.floor(rating);

    let racialModifier = 1;
    if (params.hivemind) {
        let breakpoint = TraitSelect(params.hivemind, 13, 12, 11, 10, 8, 7, 6);
        if (size <= breakpoint) {
            racialModifier *= (size * 0.05) + (1 - breakpoint * 0.05);
        } else {
            racialModifier *= 1 + (1 - (0.99 ** (size - breakpoint)));
        }
    }
    if (params.antid_thralls) {
        racialModifier *= 1 + (1 - (0.99 ** (size * Fathom(params, params.antid_thralls) / 4))) / 2;
    }
    if (params.cannibal) {
        racialModifier *= TraitSelect(params.cannibal, 1.06, 1.08, 1.1, 1.15, 1.2, 1.22, 1.24);
    }
    if (params.mantis_thralls) {
        racialModifier *= 1 + 0.15 * Fathom(params, params.mantis_thralls);
    }
    if (params.ooze) {
        racialModifier *= TraitSelect(params.ooze, 0.75, 0.8, 0.85, 0.88, 0.9, 0.92, 0.94);
    }
    if (params.government == "democracy") {
        let malus = (params.governor == "bureaucrat") ? 1 : 5;
        racialModifier *= 1 - malus / 100;
    }
    if (params.universe == "magic") {
        racialModifier *= 0.75;
        if (params.witch_hunter) {
            racialModifier *= 0.75;
        }
        if (params.warRitual) {
            let boost = params.warRitual / (params.warRitual + 75);
            if (params.witch_hunter) {
                boost *= 2.5;
            }
            racialModifier *= 1 + boost;
        }
    }
    if (params.highPop) {
        racialModifier *= TraitSelect(params.highPop, 0.5, 0.5, 0.34, 0.26, 0.212, 0.18, 0.158);
    }
    rating *= racialModifier;

    if (params.parasite) {
        if (size == 1) {
            rating += 2;
        } else if (size > 1) {
            rating += 4;
        }
    }

    if (rating <= 0 && size > 0) {
        rating = 0.01;
    }

    return rating;
}

export function TraitSelect(trait_rank, rank_tenth, rank_quarter, rank_half, rank_1, rank_2, rank_3, rank_4) {
    switch (trait_rank || 1) {
        case 0.1:
            return rank_tenth;
        case 0.25:
            return rank_quarter;
        case 0.5:
            return rank_half;
        case 1:
        default:
            return rank_1;
        case 2:
            return rank_2;
        case 3:
            return rank_3;
        case 4:
            return rank_4;
    }
}

export function AstroMod(params) {
    let mod = 1;
    if (params.astrologer) {
        let bonus = TraitSelect(params.astrologer, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7);
        if (params.unfavored) {
            mod -= bonus;
        } else {
            mod += bonus;
        }
    }
    if (params.unfavored) {
        mod *= TraitSelect(params.unfavored, -1.75, -1.5, -1.25, -1, -0.75, -0.5, -0.25);
    }
    return mod;
}

function Fathom(params, thralls) {
    let active = Math.min(100, thralls);
    if (params.torturers && active > params.torturers) {
        active -= Math.ceil((active - params.torturers) / 3);
    }
    return (active / 100) * (params.nightmare / 5);
}

export function PopFactor(params) {
    if (params.highPop) {
        return TraitSelect(params.highPop, 2, 2, 3, 4, 5, 6, 7);
    } else {
        return 1;
    }
}

export function Rand(min, max) {
    return Math.floor(Math.random() * (max - min)) + min;
}

export function SoldierRequirement(params, landers) {
    if (landers === undefined)
        landers = params.landers;

    return landers * PopFactor(params) * 3;
}

export function RankUp(rank) {
    switch (rank) {
        default:
        case 0:
            return 0;
        case 0.1:
            return 0.25;
        case 0.25:
            return 0.5;
        case 0.5:
            return 1;
        case 1:
            return 2;
        case 2:
            return 3;
        case 3:
        case 4:
            return 4;
    }
}

export function RankDown(rank) {
    switch (rank) {
        default:
        case 0:
            return 0;
        case 0.1:
        case 0.25:
            return 0.1;
        case 0.5:
            return 0.25;
        case 1:
            return 0.5;
        case 2:
            return 1;
        case 3:
            return 2;
        case 4:
            return 3;
    }
}

export function GetStarSign() {
    let date = new Date();
    if (date.getMonth() === 1 && date.getDate() >= 19 || date.getMonth() == 2 && date.getDate() <= 20) {
        return 'pisces';
    } else if (date.getMonth() == 2 && date.getDate() >= 21 || date.getMonth() == 3 && date.getDate() <= 19) {
        return 'aries';
    } else if (date.getMonth() == 5 && date.getDate() >= 22 || date.getMonth() == 6 && date.getDate() <= 22) {
        return 'cancer';
    } else {
        return 'other';
    }
}