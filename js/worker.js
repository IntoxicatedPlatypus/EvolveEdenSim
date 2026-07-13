var gStop = false;

/*
    Every message has a 'cmd' field to specify the message type.  For each cmd, there may be other fields

    Messages FROM main TO worker:
        'info'                  - Request info for updating the UI for army rating, training rate, etc.
            params                  - Sim parameters
        'start'                 - Start a simulation
            id                      - Worker index ID
            simId                   - Sim number
            params                  - Sim parameters
            stats                   - Pre-initialized statistics
        'stop'                  - Stop the simulation
        
    Messages FROM worker TO main:
        'info'                  - Response to info request
            fortressRating          - Fortress combat rating
            patrolRating            - Normal patrol combat rating
            patrolRatingDroids      - Droid-augmented patrol combat rating
            tickLength              - Length of a tick in milliseconds
            trainingRate            - Training progress (%) per tick
            forgeSoldiers           - Number of soldiers required to run the Soul Forge
        'progress'              - Update for progress bar
            increment               - Progress increment as a percentage of the sim
        'done'                  - Simulation finished
            id                      - Worker index ID
            stats                   - Result stats
        'stopped'               - Simulation stopped after a stop request
            stats                   - Partial result stats
*/
onmessage = function (e) {
    switch (e.data.cmd) {
        case 'info':
            ProvideInfo(e.data.params);
            break;
        case 'start':
            SimStart(e.data.id, e.data.simId, e.data.params, e.data.stats);
            break;
        case 'stop':
            gStop = true;
            break;
        default:
            break;
    }

    return;
}

self.onerror = function (e) {
    console.log(e.message);
    postMessage({ cmd: 'error', e: e });
}

function SimStart(id, simId, params, stats) {
    let tickLength = TickLength(params);
    var sim = {
        id: id,
        simId: simId,
        tick: 0,
        ticks: Math.round(params.hours * 3600 * 1000 / tickLength),
        tickLength: tickLength,
        threat: params.threat,
        soldiers: params.garrison,
        maxSoldiers: params.garrison,
        soldierRating: 0,
        wounded: 0,
        healRate: 0,
        trainingProgress: 0,
        trainingRate: 0,
        money: params.moneyCap,
        mercCounter: 0,
        clickerCounter: 0,
        day: Rand(0, params.orbit),
        temp: 1,
        weather: 0,
        lastEvent: -1,
        progress: 0,
        done: false,
        fail: false
    };
    /* Calculate patrol rating and training rate ahead of time for efficiency */
    sim.soldierRating = Math.round(ArmyRating(params, false, params.landers * PopFactor(params) * 3));
    sim.trainingRate = TrainingRate(params);
    sim.healRate = HealRate(params);

    LogResult(stats, " -- Sim " + sim.simId.toString().padStart(Math.floor(Math.log10(params.sims)) + 1, 0) + " --\n");

    gStop = false;

    SimScheduler(params, sim, stats);
}

function SimScheduler(params, sim, stats) {
    if (gStop) {
        SimCancel(sim, params, stats);
    } else {
        setTimeout(function () {
            SimRun(sim, params, stats);
        }, 0);
    }
}

function ProvideInfo(params) {
    var soldierRating;
    var tickLength;
    var trainingRate;
    var healRate;

    soldierRating = Math.round(ArmyRating(params, false, params.landers * PopFactor(params) * 3));
    tickLength = TickLength(params);
    trainingRate = TrainingRate(params);
    healRate = HealRate(params);

    self.postMessage({
        cmd: 'info',
        soldierRating: soldierRating,
        tickLength: tickLength,
        trainingRate: trainingRate,
        healRate: healRate
    });
}



function SimRun(sim, params, stats) {
    const ticks_per_bloodwar = 20;
    var startTime = Date.now();
    var newProgress;
    var progressIncrement;

    while (sim.tick < sim.ticks) {
        if (sim.tick % ticks_per_bloodwar == 0) {
            if (params.cautious || params.tusk) {
                UpdateWeather(sim, params, stats);
            }

            /* Fight demons */
            TritonWar(params, sim, stats);

            /* End the sim if a lander is dead */
            if (sim.fail) {
                stats.failures++;
                stats.failureTicks += sim.tick;

                if (stats.minFailureTicks > sim.tick) {
                    stats.minFailureTicks = sim.tick
                }

                break;
            }

            if (sim.wounded > 0) {
                HealSoldiers(params, sim, stats);
            }

            if (params.hireMercs == "governor") {
                HireMercs(params, sim, stats);
            }

            /* 1/3 chance to reduce merc counter -- we assume Signing Bonus was researched. */
            if (sim.mercCounter > 0) {
                let rolls = PopFactor(params);
                for (let i = 0; i < rolls && sim.mercCounter > 0; i++) {
                    if (Rand(0, 3) == 0) {
                        sim.mercCounter--;
                    }
                }
            }
        }

        if (sim.soldiers < sim.maxSoldiers) {
            TrainSoldiers(params, sim, stats);
        }
        sim.money += params.moneyIncome * (sim.tickLength / 1000);
        if (sim.money > params.moneyCap) {
            sim.money = params.moneyCap;
        }
        if (params.hireMercs == "script" || params.hireMercs == "autoclick") {
            HireMercs(params, sim, stats);
        }
        stats.totalGarrison += (sim.soldiers);

        sim.tick++;
        stats.ticks++;

        if (sim.tick % ticks_per_bloodwar == 0) {
            newProgress = Math.floor(100 * sim.tick / sim.ticks);
            progressIncrement = newProgress - sim.progress;
            if (progressIncrement >= 1 || newProgress == 100) {
                self.postMessage({
                    cmd: 'progress',
                    increment: progressIncrement
                });
                sim.progress = newProgress;
            }
            /* Only check the time occasionally.  Checking on every tick is bad for performance */
            let msElapsed = Date.now() - startTime;
            if (msElapsed > 50) {
                /* Yield CPU */
                SimScheduler(params, sim, stats);
                return;
            }
        }

        if (gStop) {
            SimCancel(sim, params, stats);
            return;
        }
    }
    if (sim.tick >= sim.ticks) {
        LogResult(stats, "Survived!\n");
        LogResult(stats, "\n");
    }
    else {
        LogResult(stats, "Died after " + (stats.ticks * sim.tickLength / 1000 / 3600).toFixed(3) + "h\n");
        LogResult(stats, "\n");
    }

    /* Report any remaining unreported progress.  Every finished sim should report 100% even if
       it fails early. */
    if (sim.progress < 100) {
        progressIncrement = 100 - sim.progress;
        self.postMessage({
            cmd: 'progress',
            increment: progressIncrement
        });
    }

    sim.done = true;

    /* Report finished results */
    self.postMessage({
        cmd: 'done',
        id: sim.id,
        stats: stats
    });
}

function SimCancel(sim, params, stats) {
    self.postMessage({
        cmd: 'stopped',
        stats: stats
    });
}


function TritonWar(params, sim, stats) {
    stats.tritonWars++;
    stats.totalPreFightThreat += sim.threat;
    if (sim.threat < stats.minPreFightThreat) {
        stats.minPreFightThreat = sim.threat;
    }
    if (sim.threat > stats.maxPreFightThreat) {
        stats.maxPreFightThreat = sim.threat;
    }

    stats.totalWounded += sim.wounded;
    if (sim.wounded > stats.maxWounded) {
        stats.maxWounded = sim.wounded;
    }

    LogVerbose(sim, params,
        "T " + sim.tick +
        " ; soldiers " + sim.soldiers +
        " ; wounded " + sim.wounded +
        " ; threat " + sim.threat);

    if (sim.threat <= 1000) {
        let upper = params.encDataAnalysis ? 125 : 100;
        sim.threat += Rand(25, upper);
    }

    let wound_cap = Math.ceil(PopFactor(params) * sim.threat / 5);

    //sim.wounded += wounded;
    //sim.soldiers -= dead;
    //stats.soldiersKilled += dead;

    let wounded = sim.wounded - sim.soldiers;
    let died = 0;

    if (wounded > 0) {
        died = Rand(0, sim.wounded + 1);
        sim.soldiers -= died;
        stats.soldiersKilled += died;

        if (params.revive) {
            let revive = Rand(0, died + 1);
            sim.soldiers += revive;
            stats.soldiersRevived += revive;
        }

        if (sim.soldiers < 0)
            sim.fail = true;
    }
    let defense;
    if (wounded > 0) {
        defense = ArmyRating(params, sim, params.landers * PopFactor(params) * 3, wounded);
    }
    else
        defense = sim.soldierRating;

    let kills = Math.min(Rand(0, defense), sim.threat);
    sim.threat -= kills;

    let hurt = Rand(0, params.landers * PopFactor(params) * 3 + 1);
    if (hurt > wound_cap)
        hurt = wound_cap;
    if (params.armored)
        hurt -= PopFactor(params);
    if (params.scales)
        hurt -= PopFactor(params);
    if (params.armorTech)
        hurt -= PopFactor(params) * params.armorTech;
    if (hurt < 0)
        hurt = 0;

    sim.wounded += hurt;
    if (sim.wounded > sim.soldiers + sim.landers * PopFactor(params) * 3) {
        sim.wounded = sim.soldiers + sim.landers * PopFactor(params) * 3
    }

    stats.totalPostFightThreat += sim.threat;
    if (sim.threat < stats.minPostFightThreat) {
        stats.minPostFightThreat = sim.threat;
    }
    if (sim.threat > stats.maxPostFightThreat) {
        stats.maxPostFightThreat = sim.threat;
    }

    LogVerbose(sim, params,
        " ; postThreat " + sim.threat +
        " ; wounded " + hurt +
        " ; dead " + died +
        "\n");
}

function TrainSoldiers(params, sim, stats) {
    if (sim.soldiers >= sim.maxSoldiers) {
        return;
    }

    sim.trainingProgress += sim.trainingRate;

    if (sim.trainingProgress >= 100) {
        let trained = Math.floor(sim.trainingProgress / 100);
        sim.soldiers += trained;
        stats.soldiersTrained += trained;
        sim.trainingProgress -= trained * 100;
        sim.hellSoldiers = Math.min(sim.hellSoldiers + trained, sim.maxHellSoldiers);
    }
}

function HireMercs(params, sim, stats) {
    var result;
    do {
        result = TryBuyMerc(params, sim, stats);
    } while (result == true);

    if (sim.money < stats.minMoney) {
        stats.minMoney = sim.money;
    }
    return;
}

function TryBuyMerc(params, sim, stats) {

    /* Filter out no-buy cases in stages to avoid calculating merc price every time */

    switch (params.hireMercs) {
        case "off":
            return false;
        case "governor": /* Governor task: Merc Recruitment */
        case "script": /* Volch Script */
            if (sim.soldiers + params.mercBuffer >= sim.maxSoldiers) {
                return false;
            }
            /* else proceed */
            break;
        case "autoclick": /* Autoclick */
            sim.clickerCounter++;
            if ((sim.clickerCounter * sim.tickLength) / 1000 < params.clickerInterval) {
                return false;
            } else {
                sim.clickerCounter = 0;
                if (sim.soldiers >= sim.maxSoldiers) {
                    return false;
                }
            }
            break;
        default: return false;
    }

    var price = MercPrice(params, sim, stats);
    if (price > sim.money) {
        return false;
    }

    switch (params.hireMercs) {
        case "governor":
            let reserve = params.moneyCap * (params.mercReserve / 100);
            if (sim.money + params.moneyIncome < reserve && price > params.moneyIncome) {
                return false;
            }
            break;
        case "script":
            var moneyThreshold = params.moneyCap * (params.scriptCapThreshold / 100.0);
            var incomeThreshold = params.moneyIncome * params.scriptIncome;

            if (sim.money > moneyThreshold || price <= incomeThreshold) {
                break;
            } else {
                return false;
            }
        default:
            return false;
    }

    /* Passed all checks.  Hire a merc */
    sim.money -= price;
    sim.soldiers++;
    if (sim.hellSoldiers < sim.maxHellSoldiers) {
        sim.hellSoldiers++;
    }
    stats.mercCosts += price;
    sim.mercCounter++;
    stats.mercsHired++;

    if (price > stats.maxMercPrice) {
        stats.maxMercPrice = price;
    }

    return true;
}

function MercPrice(params, sim, stats) {
    var price = Math.round((1.24 ** sim.soldiers) * 75) - 50;
    if (price > 25000) {
        price = 25000;
    }
    if (sim.mercCounter > 0) {
        price *= 1.1 ** sim.mercCounter;
    }
    if (params.brute) {
        price *= TraitSelect(params.brute, 0.85, 0.8, 0.75, 0.5, 0.4, 0.35, 0.3);
    }
    if (params.orc_thralls) {
        price *= 0.5 * Fathom(params, params.orc_thralls);
    }
    if (params.highPop) {
        price *= TraitSelect(params.highPop, 0.5, 0.5, 0.34, 0.26, 0.212, 0.18, 0.158);
    }

    /* Convert to millions */
    price /= 1000000.0;

    return price;
}

function HealRate(params) {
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
    if (params.astrology == "cancer") {
        healCredits = Math.max(0, healCredits + Math.round((params.astroWish ? 8 : 5) * AstroMod(params)));
    }
    if (params.bacTanks) {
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

function HealSoldiers(params, sim, stats) {
    if (sim.wounded <= 0) {
        return;
    }

    var healRate = sim.healRate;
    var healed = Math.floor(healRate);

    var chance = healRate - healed;
    if (Math.random() <= chance)
        healed++;

    sim.wounded -= healed;
    if (sim.wounded < 0) {
        sim.wounded = 0;
    }
}

function PatrolCasualties(params, sim, stats, demons, ambush) {
    var armor;
    if (ambush) {
        /* Armor is ineffective in an ambush, and demons are stronger */
        armor = 0;
        demons = Math.round(demons * (1 + Math.random() * 3));
    } else {
        armor = params.armorTech;
        if (params.apexPredator) {
            armor = 0;
        }
        if (params.armored) {
            armor += TraitSelect(params.armored, 0, 1, 1, 2, 2, 2, 2);
        }
        if (params.tortosian_thralls) {
            armor += Math.floor(2 * Fathom(params, params.tortosian_thralls));
        }
        if (params.scales) {
            armor += TraitSelect(params.scales, 0, 1, 1, 1, 1, 2, 2);
        }
    }

    let casualties = Math.round(Math.log2((demons / params.patrolSize) / (armor || 1))) - Rand(0, armor);
    let dead = 0;

    if (casualties > 0) {
        if (casualties > params.patrolSize) {
            casualties = params.patrolSize;
        }
        casualties = Rand((ambush ? 1 : 0), (casualties + 1));
        dead = Rand(0, (casualties + 1));
        let wounded = casualties - dead;
        if (params.instincts) {
            let proportion = TraitSelect(params.instincts, 0.1, 0.15, 0.25, 0.5, 0.6, 0.65, 0.7);
            let reduction = Math.floor(dead * proportion);
            dead -= reduction;
            wounded += reduction;
        }
        sim.wounded += wounded;
        sim.soldiers -= dead;
        stats.soldiersKilled += dead;
        if (ambush) {
            stats.ambushDeaths += dead;
        }
    }

    return dead;
}

function TickLength(params) {
    let tickLength = 250;
    if (params.hyper) {
        tickLength *= TraitSelect(params.hyper, 0.99, 0.98, 0.97, 0.95, 0.94, 0.93, 0.92);
    }
    if (params.slow) {
        tickLength *= TraitSelect(params.slow, 1.14, 1.13, 1.12, 1.1, 1.08, 1.06, 1.05);
    }
    return tickLength;
}

/* Returns soldier training rate in progress points (%) per tick */
function TrainingRate(params) {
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
    if (params.bunkers && params.spectral_training) {
        rate *= 1 + params.bunkers * TrainingBonus(0.1, params);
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

function ArmyRating(params, sim, size, wound) {
    var rating = size;
    var wounded = 0;

    if (wound != undefined) {
        wounded = wound;
    }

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

function TraitSelect(trait_rank, rank_tenth, rank_quarter, rank_half, rank_1, rank_2, rank_3, rank_4) {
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

function AstroMod(params) {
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

function PopFactor(params) {
    if (params.highPop) {
        return TraitSelect(params.highPop, 2, 2, 3, 4, 5, 6, 7);
    } else {
        return 1;
    }
}

function UpdateWeather(sim, params, stats) {
    sim.day++;
    if (sim.day >= params.orbit) {
        sim.day = 0;
    }

    /* TODO: cata / decay */

    if (params.orbit_decayed) {
        sim.temp = 1;
        sim.weather = -1;
    }
    if (Rand(0, 5) == 0) {

        let season = 0;
        if (params.elliptical) {
            season = Math.floor(sim.day / Math.round(params.orbit / 6));
            season = Math.min(3, Math.round(season * 4 / 6));
        } else {
            /* Yes, season 4 is a thing in the real game too... */
            season = Math.floor(sim.day / Math.round(params.orbit / 4));
        }

        let temp = Rand(0, 3);
        let sky = Rand(0, 5);
        /* Wind doesn't need to be simmed at the moment */
        /* let wind = Rand(0, 3); */

        switch (params.biome) {
            case 'oceanic':
            case 'swamp':
                if (sky > 0 && Rand(0, 3) == 0) {
                    sky--;
                }
                break;
            case 'tundra':
            case 'taiga':
                if (season == 3) {
                    temp = 0;
                } else if (temp > 0 && Rand(0, 2) == 0) {
                    temp--;
                }
                break;
            case 'desert':
                if (sky < 4 && Rand(0, 2) == 0) {
                    sky++;
                }
                break;
            case 'ashland':
                if (Rand(0, 2) == 0) {
                    if (sky < 1) {
                        sky++;
                    } else if (sky > 2) {
                        sky--;
                    }
                }
            /* Falls through */
            case 'volcanic':
                if (season == 1) {
                    temp = 2;
                } else if (temp < 2 && Rand(0, 2) == 0) {
                    /* Permafrost check -- ashland / volcanic can't be permafrost? */
                    temp++;
                }
                break;
            default:
                break;
        }

        switch (season) {
            case 0:
                if (sky > 0 && Rand(0, 3) == 0) {
                    sky--;
                }
                break;
            case 1:
                if (temp < 2 && Rand(0, 3) == 0) {
                    temp++;
                }
                break;
            case 2:
                /* Skip wind
                if (wind > 0 && Rand(0, 3) == 0) {
                    wind--;
                }
                */
                break;
            case 3:
                if (temp > 0 && Rand(0, 3) == 0) {
                    temp--;
                }
                break;
            default:
                break;
        }

        /* Skip wind
        if (params.stormy && wind > 0 && Rand(0, 2) == 0) {
            // rejuvenated also affects wind here
            wind--;
        }
        */

        if (sky == 0) {
            sim.weather = 0;
        } else if (sky >= 1 && sky <= 2) {
            sim.weather = 1;
        } else {
            sim.weather = 2;
            /* Don't sim darkness, as weather 2 and weather 1 are the same for our purposes...
            
            if (params.darkness) {
                if (Rand(0, 7 - TraitSelect( params.darkness, 0, 1, 2, 3, 4, 5, 6 )) == 0) {
                    sim.weather = 1;
                }
            }
            */
        }

        if (temp == 0) {
            let min_temp = 0;
            if (season == 1 || params.biome == 'hellscape' || (params.biome == 'eden' && season != 3)) {
                /* Permafrost check -- hellscape can't be permafrost? */
                min_temp = 1;
            }
            sim.temp = Math.max(min_temp, sim.temp - 1);
        } else if (temp == 2) {
            let max_temp = 2;
            if (season == 3 || (params.biome == 'eden' && season != 1)) {
                max_temp = 1;
            }
            sim.temp = Math.min(max_temp, sim.temp + 1);
        }
    }

    if (sim.weather == 0) {
        stats.rainy++;
        if (sim.temp > 0) {
            stats.wet++;
        }
    }
}

function Rand(min, max) {
    return Math.floor(Math.random() * (max - min)) + min;
}

function LogResult(stats, str) {
    stats.outputStr += str;
}

function LogVerbose(stats, params, str) {
    if (!params.verbose) return;
    LogResult(stats, str);
}

function TimeStr(sim) {
    let seconds = Math.round(sim.tick * sim.tickLength / 1000);
    let minutes = Math.floor(seconds / 60);
    seconds = seconds % 60;
    let hours = Math.floor(minutes / 60);
    minutes = minutes % 60;

    let str = "";

    if (hours < 100) {
        str += "0";
    }
    if (hours < 10) {
        str += "0";
    }
    str += hours.toString() + ":";
    if (minutes < 10) {
        str += "0";
    }
    str += minutes.toString() + ":";
    if (seconds < 10) {
        str += "0";
    }
    str += seconds.toString();

    return str;
}


