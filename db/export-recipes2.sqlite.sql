BEGIN TRANSACTION;
CREATE TABLE IF NOT EXISTS Ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL
        );
CREATE TABLE IF NOT EXISTS LoginAttempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ip TEXT,
            username TEXT,
            attemptTime INTEGER, -- store as Unix timestamp
            success INTEGER -- 0 = fail, 1 = success
        );
CREATE TABLE IF NOT EXISTS Permissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            code TEXT
        );
CREATE TABLE IF NOT EXISTS RecipeIngredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipeId INTEGER,
            ingredientId INTEGER,
            amount REAL NOT NULL,
            uom TEXT NOT NULL DEFAULT '',
            CONSTRAINT "FK_RecipeIngredients_Ingredients_IngredientId" FOREIGN KEY ("IngredientId") REFERENCES "Ingredients" ("Id") ON DELETE CASCADE,
            CONSTRAINT "FK_RecipeIngredients_Recipes_RecipeId" FOREIGN KEY ("RecipeId") REFERENCES "Recipes" ("Id") ON DELETE CASCADE
        );
CREATE TABLE IF NOT EXISTS RecipeTags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipeId TEXT NOT NULL,
            tagId TEXT NOT NULL,
            CONSTRAINT "FK_RecipeTags_Recipes_RecipeId" FOREIGN KEY ("RecipeId") REFERENCES "Recipes" ("Id") ON DELETE CASCADE,
            CONSTRAINT "FK_RecipeTags_Tags_TagId" FOREIGN KEY ("TagId") REFERENCES "Tags" ("Id") ON DELETE CASCADE
        );
CREATE TABLE IF NOT EXISTS "Recipes" (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            duration INTEGER NOT NULL DEFAULT 0,
            portion INTEGER NOT NULL DEFAULT 0
        , image TEXT);
CREATE TABLE IF NOT EXISTS RolePermissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            permissionId INTEGER,
            roleId INTEGER
        );
CREATE TABLE IF NOT EXISTS Roles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            code TEXT UNIQUE
        );
CREATE TABLE IF NOT EXISTS Tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL
        );
CREATE TABLE IF NOT EXISTS UserRefreshTokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER NOT NULL,
            refreshTokenHash TEXT NOT NULL,
            deviceInfo TEXT,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            lastUsed DATETIME DEFAULT CURRENT_TIMESTAMP
        );
CREATE TABLE IF NOT EXISTS UserRoles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER,
            roleId INTEGER  
        );
CREATE TABLE IF NOT EXISTS Users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            surname TEXT,
            username TEXT UNIQUE,
            password TEXT,
            email TEXT UNIQUE
        , loginAttempts INTEGER DEFAULT 0, oauthProvider TEXT, oauthUserId TEXT);
INSERT INTO "Ingredients" ("id","name") VALUES (1,'Makaroni');
INSERT INTO "Ingredients" ("id","name") VALUES (2,'Maltā gaļa');
INSERT INTO "Ingredients" ("id","name") VALUES (3,'Sāls');
INSERT INTO "Ingredients" ("id","name") VALUES (4,'Pipari');
INSERT INTO "Ingredients" ("id","name") VALUES (5,'Tomātu mērce');
INSERT INTO "Ingredients" ("id","name") VALUES (6,'Milti');
INSERT INTO "Ingredients" ("id","name") VALUES (7,'Sīpoli');
INSERT INTO "Ingredients" ("id","name") VALUES (8,'Burkāni');
INSERT INTO "Ingredients" ("id","name") VALUES (9,'Ķiploku pārslas');
INSERT INTO "Ingredients" ("id","name") VALUES (10,'Karijs');
INSERT INTO "Ingredients" ("id","name") VALUES (11,'Kāposti');
INSERT INTO "Ingredients" ("id","name") VALUES (12,'Etiķis (9%)');
INSERT INTO "Ingredients" ("id","name") VALUES (13,'Cukurs');
INSERT INTO "Ingredients" ("id","name") VALUES (14,'Eļļa');
INSERT INTO "Ingredients" ("id","name") VALUES (15,'Gurķis');
INSERT INTO "Ingredients" ("id","name") VALUES (16,'Ķiploki');
INSERT INTO "Ingredients" ("id","name") VALUES (17,'Sinepes (krievu)');
INSERT INTO "Ingredients" ("id","name") VALUES (18,'Saldais krējums');
INSERT INTO "Ingredients" ("id","name") VALUES (37,'Pilngraudu auzu pārslas');
INSERT INTO "Ingredients" ("id","name") VALUES (38,'Kviešu milti');
INSERT INTO "Ingredients" ("id","name") VALUES (39,'Tumšā šokolāde');
INSERT INTO "Ingredients" ("id","name") VALUES (40,'Brūnais cukurs');
INSERT INTO "Ingredients" ("id","name") VALUES (41,'Sviests');
INSERT INTO "Ingredients" ("id","name") VALUES (43,'Olas');
INSERT INTO "Ingredients" ("id","name") VALUES (44,'Vaniļas pupiņu pasta');
INSERT INTO "Ingredients" ("id","name") VALUES (45,'Cepamais pulveris');
INSERT INTO "Ingredients" ("id","name") VALUES (46,'Kanēlis');
INSERT INTO "Ingredients" ("id","name") VALUES (47,'Āboli');
INSERT INTO "Ingredients" ("id","name") VALUES (48,'Vaniļas cukurs');
INSERT INTO "Ingredients" ("id","name") VALUES (49,'Mandeļu milti');
INSERT INTO "Ingredients" ("id","name") VALUES (50,'Cūkas gaļa');
INSERT INTO "Ingredients" ("id","name") VALUES (51,'Citrons');
INSERT INTO "Ingredients" ("id","name") VALUES (52,'Malti pipari');
INSERT INTO "Ingredients" ("id","name") VALUES (53,'Ūdens');
INSERT INTO "Ingredients" ("id","name") VALUES (54,'Majonēze');
INSERT INTO "Ingredients" ("id","name") VALUES (55,'Kūpinātas paprikas pulveris');
INSERT INTO "Ingredients" ("id","name") VALUES (56,'Ķiploku pulveris');
INSERT INTO "Ingredients" ("id","name") VALUES (57,'Sīpolu pulveris');
INSERT INTO "Ingredients" ("id","name") VALUES (58,'Tomātu pasta');
INSERT INTO "Ingredients" ("id","name") VALUES (59,'Kartupeļi');
INSERT INTO "Ingredients" ("id","name") VALUES (60,'Siers');
INSERT INTO "Ingredients" ("id","name") VALUES (61,'Paprika');
INSERT INTO "Ingredients" ("id","name") VALUES (62,'Kukurūza');
INSERT INTO "Ingredients" ("id","name") VALUES (63,'Konservēti tomāti sagriezti');
INSERT INTO "Ingredients" ("id","name") VALUES (64,'Pupiņas konservētas');
INSERT INTO "Ingredients" ("id","name") VALUES (65,'Tortiljas plāceņi');
INSERT INTO "Ingredients" ("id","name") VALUES (66,'Kviešu milti');
INSERT INTO "Ingredients" ("id","name") VALUES (67,'Auksts ūdens');
INSERT INTO "Ingredients" ("id","name") VALUES (68,'Sinepes');
INSERT INTO "Ingredients" ("id","name") VALUES (69,'Manna');
INSERT INTO "Ingredients" ("id","name") VALUES (70,'Tomāti');
INSERT INTO "Ingredients" ("id","name") VALUES (71,'Baziliks');
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (1,'::ffff:127.0.0.1','asd',1749643564768,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (2,'::ffff:127.0.0.1','FEFE',1749644539072,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (3,'::ffff:127.0.0.1','FEFEEFEFS',1749644542075,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (4,'::ffff:127.0.0.1','arccuks',1749680133230,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (5,'::ffff:127.0.0.1','arccuks',1750093748125,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (6,'62.85.35.204','zxc',1750097817232,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (7,'140.248.36.184','Test',1750097920361,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (8,'62.85.35.204','arccuks',1750098726357,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (9,'78.84.250.123','arccuks',1750532472944,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (10,'78.84.250.123','arccuks',1750532475565,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (11,'78.84.250.123','arccuks',1750532484926,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (12,'78.84.250.123','arccuks',1750532771092,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (13,'46.109.238.217','arccuks',1750533676192,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (14,'46.109.238.217','arccuks',1750533680994,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (15,'46.109.238.217','arccuks',1750533692829,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (16,'78.84.250.123','arccuks',1750578225726,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (17,'46.109.238.217','arccuks',1750599964912,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (18,'80.89.78.66','arccuks',1750679172607,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (19,'46.109.49.228','arccuks',1750880855000,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (20,'84.15.223.185','laima',1752163951287,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (21,'84.15.223.185','laima',1752163962705,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (22,'84.15.223.185','laima',1752163970316,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (23,'78.84.250.123','arccuks',1752164011113,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (24,'62.85.35.193','arccuks',1752164961802,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (25,'62.85.35.193','arccuks',1752167002245,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (26,'78.84.250.123','Arccuks',1752179617654,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (27,'78.84.250.123','arccuks',1752179631715,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (28,'62.85.35.193','arccuks',1752180198929,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (29,'78.84.229.107','arccuks',1752498024965,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (30,'78.84.229.107','laima',1752498363787,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (31,'78.84.229.107','arccuks',1752498443030,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (32,'78.84.229.107','arccuks',1752498500350,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (33,'78.84.229.107','laima',1752498596779,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (34,'78.84.250.123','laima',1752498704157,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (35,'78.84.229.107','arccuks',1752503990811,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (36,'62.85.23.187','arccuks',1752586808727,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (37,'80.250.54.27','arccuks',1752736873096,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (38,'62.85.25.106','arccuks',1753004385295,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (39,'62.85.25.106','arccuks',1753013258816,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (40,'62.85.25.106','arccuks',1753017385621,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (41,'62.85.25.106','arccuks',1753017395793,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (42,'78.84.226.240','sarmf',1753023234027,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (43,'78.84.226.240','sarmf',1753023244322,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (44,'62.85.25.106','arccuks',1753026172693,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (45,'78.84.250.123','laima',1753448255953,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (46,'78.84.250.123','laima',1753448255956,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (47,'62.85.25.106','laima',1753473869206,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (48,'62.85.25.106','laima',1753473905367,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (49,'::1','arccuks',1753474227096,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (50,'::1','arccuks',1753562415496,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (51,'::1','arccuks',1753562546342,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (52,'::1','arccuks',1753562613528,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (53,'::1','arccuks',1753563174298,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (54,'::1','arccuks',1753563565761,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (55,'::1','arccuks',1753563710580,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (56,'::1','arccuks',1753564754394,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (57,'::1','arccuks',1755240662348,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (58,'::1','arccuks',1755240680651,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (59,'::1','arccuks',1756506465114,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (60,'::1','arccuks',1756537100841,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (61,'::1','arccuks',1758305017258,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (62,'::1','arccuks',1758306450150,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (63,'::1','arccuks',1765402025662,0);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (64,'::1','arccuks',1765402027667,1);
INSERT INTO "LoginAttempts" ("id","ip","username","attemptTime","success") VALUES (65,'::1','arccuks',1765402572938,1);
INSERT INTO "Permissions" ("id","name","code") VALUES (1,'Dzēst visu','DeleteAll');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (66,3,3,3.0,'ēdam');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (67,3,12,200.0,'ml');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (68,3,17,4.0,'ēdam');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (69,3,13,200.0,'ml');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (70,3,15,4.0,'kg');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (71,3,14,100.0,'ml');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (72,3,4,1.0,'tējkarote');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (73,3,16,4.0,'ēdam');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (74,2,3,1.0,'tēj');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (75,2,12,4.0,'ēdam');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (76,2,11,500.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (77,2,13,3.0,'ēdam');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (78,2,14,4.0,'ēdam');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (79,2,8,100.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (80,1,9,1.0,'pārkaisa');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (81,1,10,1.0,'pārkaisa');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (82,1,3,2.0,'pārkaisa');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (83,1,2,1200.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (84,1,5,6.0,'ēdam karotes');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (85,1,6,1.0,'pārkaisa');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (86,1,18,500.0,'ml');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (87,1,7,2.0,'gab');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (88,1,1,500.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (89,1,4,2.0,'pārkaisa');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (90,1,8,2.0,'gab');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (91,7,3,1.0,'šķipsniņa');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (93,7,13,80.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (94,7,39,100.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (95,7,40,80.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (96,7,41,60.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (97,7,37,150.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (98,7,38,100.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (99,7,43,1.0,'gab.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (100,7,44,2.0,'tējk.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (101,7,45,0.5,'tējk.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (102,7,14,60.0,'ml');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (103,7,46,0.66,'tējk.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (104,8,6,300.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (105,8,13,175.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (106,8,43,1.0,'gab.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (107,8,47,750.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (108,8,41,200.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (109,8,45,2.0,'tējkarotes');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (110,8,48,1.0,'tējkarote');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (111,8,3,1.0,'šķipsniņa');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (112,8,49,100.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (113,9,3,2.0,'tēj');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (114,9,14,50.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (115,9,12,120.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (116,9,7,500.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (117,9,13,4.0,'ēdam');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (118,9,50,1000.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (119,9,51,1.0,'gabals');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (120,9,52,1.0,'tēj.k');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (121,9,53,70.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (122,10,3,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (123,10,52,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (124,10,17,1.0,'tējk');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (125,10,5,1.0,'tējk');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (126,10,13,0.5,'tējk');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (127,10,54,200.0,'g');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (128,10,56,0.5,'tējk');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (129,10,57,0.5,'tējk');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (130,10,55,1.0,'tējk');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (131,11,2,1.0,'kg');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (132,11,41,100.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (133,11,43,2.0,'gab');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (134,11,52,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (135,11,58,4.0,'ēdkar.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (136,11,59,1.0,'kg');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (137,11,60,100.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (138,11,3,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (139,11,7,1.0,'gab');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (140,11,8,1.0,'gab');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (141,11,61,1.0,'gab');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (142,11,62,1.0,'mazā bundža');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (143,12,2,450.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (144,12,52,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (145,12,62,1.0,'bundža');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (146,12,63,1.0,'mazā bundža');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (147,12,64,1.0,'mazā bundža');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (148,12,7,1.0,'gab.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (149,12,18,1.0,'200 ml');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (150,12,3,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (151,12,65,1.0,'iepak. 8 gab.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (152,13,38,0.0,'');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (153,13,3,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (154,13,43,3.0,'gab.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (155,13,52,1.0,'pēc garšas');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (156,13,41,125.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (157,13,60,100.0,'grami');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (158,13,67,0.5,'dl');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (159,13,68,2.0,'ēdkar.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (160,13,71,0.5,'tējk.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (161,13,18,200.0,'ml');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (162,13,69,1.0,'ēdkar.');
INSERT INTO "RecipeIngredients" ("id","recipeId","ingredientId","amount","uom") VALUES (163,13,70,7.0,'gab.');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (1,'1','3');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (2,'1','4');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (3,'1','2');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (4,'1','1');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (5,'2','5');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (6,'2','1');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (7,'3','7');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (8,'3','6');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (9,'3','1');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (13,'7','20');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (14,'7','18');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (15,'7','21');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (16,'7','19');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (17,'8','22');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (18,'9','23');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (19,'9','1');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (20,'9','6');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (21,'9','24');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (22,'9','2');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (24,'10','1');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (25,'10','25');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (26,'11','2');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (27,'12','2');
INSERT INTO "RecipeTags" ("id","recipeId","tagId") VALUES (28,'13','26');
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (1,'Krēmīgie makaroni ar gaļu','<p>Uzliek vārīties ūdeni makaroniem (pieber sāli ūdenim pēc vēlmes).</p><p>Paralēli uzliek cepties malto gaļu.<br>Sākt griezt sīpolus, un rīvēt burkānus.</p><p>Gaļai cepjoties, 1x ar sāls dzirnaviņām apkaisu visu malto gaļu, un tāpat ar pipariem.</p><p>Kad ūdens uzvārījies lieku iekšā makaronus.</p><p>Īsi pirms gaļa gatava, vēlreiz to apkaisu ar sāli un pipariem, kad gaļa gatava, pārlieku to atsevišķā traukā.<br>Uz pannas pieleju svaigu eļļu un lieku cepties sīpolus.</p><p>Kad sīpoli sāk kļūt zeltaini, lieku klāt burkānus.</p><p>Kad burkāni gatavi, plānā kārtā uzlieku miltu slāni, un maisu uz pannas esošo masu ar burkāniem un sīpoliem.<br>Cepju, līdz milti ir sajaukušies tas veido tādu mazliet ķepīgu masu.</p><p>Kad makaroni gatavi, nokāšu.<br>Pievienoju sīpolu/burkānu masu, pievienoju sacepto malto gaļu.<br>Pievienoju saldo krējumu un tomātu mērci.<br>Pēc sajutām to visu pārkaisu ar ķiploku pārslām un kariju.</p><p>Iegūto masu maisu līdz tā iegūst krēmīgu tekstūru tomātu mērce ir izmaisījusies.</p><p>Gatavs pasniegšanai.</p>',60,6,NULL);
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (2,'Kāpostu burkānu salāti','<p>Sarīvē vai smalki sagriež kāpostu un burkānus.</p><p>Liek lielā bļodā, pievieno sāli, etiķi, cukuru un eļļu.<br>(Ja vēlas vairāk sķidruma, pievieno arī ūdeni, tik pat cik etiķi).</p><p>Visu kārtīgi sajauc, un liek uz kādu 1h nostāvēties, lai salāti savelkas.</p>',15,4,NULL);
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (3,'Gurķi sinepju marinādē','<ul><li>Gurķus nomizo un sagriež sev vēlamās formās (man patīk kubiņos 1.5cm - 2cm)</li><li>Samizo un sakapā ķiplokus</li><li>Pievieno visas sastāvdaļas un liek ievilkties uz vismaz 12h. (es parasti lieku ledusskapī).<br><br></li><li>Ja ir vēlme tos sagatavot ziemai</li><li>Pildam burkās un liekam burkas vārīties ~20min un mazas uguns, lai neiet pāri marināde.</li><li>Vākojam ciet un voila<br><br>(no 1 porcijas ar 4kg sanāk 10 0.5l burkas ziemai)</li></ul><p>tests</p>',40,4,NULL);
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (7,'Mīkstie auzu pārslu un šokolādes cepumi','<ol><li>1. Mikserbļodā liek sviestu (istabas temperatūrā), cukuru, sāli un vaniļu. Tad puto kādu minūti, pēc tam iekuļ olu un eļļu.</li><li>2. Bļodā iemaisa auzu pārslas, miltus, kanēli, cepamo pulveri. Tad iemaisa sasmalcinātu šokolādi vai šokolādes čipšus.</li><li>3. Pannā, kas izklāta ar cepamo papīru, ar ēdamkaroti liek paliela izmēra piciņas, tās nedaudz saplacina. Tad liek līdz 175<sup>o</sup>C sakarsētā cepeškrāsnī un cep 12-14 min.</li><li>4. Gatavos cepumus izņem no cepeškrāsns un atdzesē pannā 20 min, tad tos noņem.</li></ol>',40,4,NULL);
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (8,'Ābolu drupaču kūka','<p>1. Sviestu saputo ar cukuru, vaniļas cukuru, šķipsniņu sāli un olu.</p><p>2. Miltus samaisa ar cepamo pulveri un mandeļu miltiem. Mandeļu miltu vietā var likt parastoss</p><p>3. Visu sajauc kopā un ar pirkstiem sadrupina.</p><p>4. Lielāko daļu no drupačām izber veidnā un izlīdzina.</p><p>5. Virsū kārto sagrieztus ābolus + cukuru + kanēli.</p><p>6. Virsū uzkaisa atlikušās drupačas.</p><p>7. Cep 180 grādos apmēram 45 min.</p>',60,1,'uploads/image_1743356061390.png');
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (9,'Tradicionālais cūkas šašļiks','<ol><li>Gaļu atdala no cīpslām un plēvēm. Sagriež sev tīkamos gabalos, piemēram 4x4 cm.</li><li>Sīpolus sagriež vidēji smalkos gredzenos.</li><li>Sajauc ar gaļu un kārtīgi izspaida, lai sīpoli sāk suloties.</li><li>Ja vēlas, pievieno citrona šķēlītes.</li><li>Etiķi, ūdeni un eļļu sajauc, un pievieno gaļai. (Var jaukt atsevišķa traukā)</li><li>Pievieno sāli pirapus un pārējās garšvienas.</li><li>Ja ir vēlme var vēlreiz izspaidīt gaļu ar garšvienu un sīpolu masu.</li><li>Liek traukā vai spainīti.</li></ol>',40,4,NULL);
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (10,'Mājas Big Tasty mērce','<ul><li>Sajauc visas sastāvdaļas bļodiņā.</li><li>Ieliec mērci ledusskapī uz vismaz 30min.</li></ul><p><br></p><ul><li>Pēc vēlēšanās: pāris pilienu citrona sulas vai ābolu etiķa, lai līdzsvarotu garšu</li><li>var izmantot Dižonas sinepes, ja gribas maigāku garšu</li><li>Sāls un melnie pipari pēc garšas</li><li>Tomātu mērces vietā var lietot kečupu</li><li>Kā majonēzi izmantoju Heinz</li></ul>',15,4,'uploads/image_1752504984053.png');
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (11,'Kartupeļu biezeņa sacepums ar gaļu','<p>Apcep sīpolus un papriku, cepjoties pieliek sarīvētus burkānus. Atsevišķi apcep gaļu. Sajauc kopā gaļu ar ceptajiem dārzeņiem, tomātu pastu un kururūzu. Sāla un piparo.&nbsp;</p><p>Kartupeļus izvāra, pieliek sviestu un samīca biezputrā, pieliek sāli un olas.</p><p>Cepamformā liek gatavo gaļas maisījumu, virsū liek kartupeļu masu, pārkaisa ar sieru.</p><p>Cep 180 grādos līdz brūna garoziņa.&nbsp;</p>',100,5,NULL);
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (12,'Chili con carne','<p>1. Sasmalcina vienu vidēji lielu sīpolu un apce, pievieno malto gaļu.</p><p>2. Kad gaļa apcepusies, pievieno konservētus sasmalcinātus tomātus un sautē uz lēnas uguns aptuveni 20 min.</p><p>3. Pievieno sāli un garšvielas pēc savas gaumes.</p><p>4. Pievieno kukurūzu un pupiņas, saldo krējumu un vēl pasautē&nbsp; 5 min.</p><p>5. Beigās pievieno sagrieztu tortilju un visu kārtīgi izmaisa.</p>',40,4,NULL);
INSERT INTO "Recipes" ("id","name","description","duration","portion","image") VALUES (13,'Tomātu pīrāgs franču gaumē','<p>1. Sviestu izkausē, pievieno ūdeni un miltus. Samīca visu kopā un ieklāj cepešpannā.</p><p>2. Sarīvē sieru, sagriež tomātus.</p><p>3. Mīklu nosmērē ar sinepēm un uzkaisa mannu. Uzklāj tomātu šķēles.</p><p>4. Saputotās olās iemaisa sarīvēto sieru, krējumu, sāli un baziliku. Masu pārlej tomātiem, uzkaisa maltos melnos piparus.</p><p>5. Cep 200 grādos apmēram 40 min.</p>',60,5,NULL);
INSERT INTO "RolePermissions" ("id","permissionId","roleId") VALUES (1,1,1);
INSERT INTO "Roles" ("id","name","code") VALUES (1,'Admins','ADMIN');
INSERT INTO "Roles" ("id","name","code") VALUES (2,'User','USER');
INSERT INTO "Tags" ("id","name") VALUES (1,'Artūrs');
INSERT INTO "Tags" ("id","name") VALUES (2,'Gaļas ēdiens');
INSERT INTO "Tags" ("id","name") VALUES (3,'Makaroni');
INSERT INTO "Tags" ("id","name") VALUES (4,'Garšīgs');
INSERT INTO "Tags" ("id","name") VALUES (5,'Salāti');
INSERT INTO "Tags" ("id","name") VALUES (6,'Marinēšana');
INSERT INTO "Tags" ("id","name") VALUES (7,'Gurķi');
INSERT INTO "Tags" ("id","name") VALUES (18,'Cepumi');
INSERT INTO "Tags" ("id","name") VALUES (19,'Saldie');
INSERT INTO "Tags" ("id","name") VALUES (20,'Šokolādes');
INSERT INTO "Tags" ("id","name") VALUES (21,'Laima');
INSERT INTO "Tags" ("id","name") VALUES (22,'Kūkas');
INSERT INTO "Tags" ("id","name") VALUES (23,'Jāņi');
INSERT INTO "Tags" ("id","name") VALUES (24,'Šašļiks');
INSERT INTO "Tags" ("id","name") VALUES (25,'Mērce');
INSERT INTO "Tags" ("id","name") VALUES (26,'Dārzeņu ēdiens');
INSERT INTO "UserRefreshTokens" ("id","userId","refreshTokenHash","deviceInfo","createdAt","lastUsed") VALUES (7,2,'$2b$10$Cmy1nNjeL8UZyePry1E0OeNm6/u8jOFpubQcb3Oxtj3cJwGwgVKRu','Android 10',1753448256019,1753448256019);
INSERT INTO "UserRefreshTokens" ("id","userId","refreshTokenHash","deviceInfo","createdAt","lastUsed") VALUES (8,2,'$2b$10$KQ0cixQg2dT5JcPVVbLQWeCxXJggmEI3I2Vv6hmkbYXcsw6FP26Qi','Android 10',1753448256025,1753448256025);
INSERT INTO "UserRefreshTokens" ("id","userId","refreshTokenHash","deviceInfo","createdAt","lastUsed") VALUES (9,2,'$2b$10$1j0qONLl31QKZner7ZQnG.P8mDZ3.Ps2u6yNJJYjnPVCp5eA4unYq','Windows 10',1753473869266,1753473905426);
INSERT INTO "UserRefreshTokens" ("id","userId","refreshTokenHash","deviceInfo","createdAt","lastUsed") VALUES (65,1,'$2b$10$BU.shO.FvcSry9E2qj9QLOMVtJx7GKXwZv08N/K11xL4aDubfizf.','Windows 10',1765402572994,1765402572994);
INSERT INTO "UserRoles" ("id","userId","roleId") VALUES (1,1,1);
INSERT INTO "UserRoles" ("id","userId","roleId") VALUES (2,4,2);
INSERT INTO "Users" ("id","name","surname","username","password","email","loginAttempts","oauthProvider","oauthUserId") VALUES (1,'Arturs','Vītoliņš','arccuks','$2b$10$CNxVr8YpN5nHWNyKMCfeq.YATpx1MBf2o3xze5ohfSRR.eaWuI7CG','arccuks@gmail.com',0,NULL,NULL);
INSERT INTO "Users" ("id","name","surname","username","password","email","loginAttempts","oauthProvider","oauthUserId") VALUES (2,'Laima','Vītoliņa','laima','$2b$10$wAuJ0t2ID1600LZVG9xF9OyMSjTAqc2U/HJz7Xr75tQ.bA/yH8Mnm','laima.viitolina@gmail.com',0,NULL,NULL);
INSERT INTO "Users" ("id","name","surname","username","password","email","loginAttempts","oauthProvider","oauthUserId") VALUES (3,'Sarmīte','Freidenfelde','sarmf','$2b$10$8lCCMmgVWtV.z/ETBnPIGu3yU6ArRbki.bNmdv4u.uNkwMI1napQa','sarmf@inbox.lv',0,NULL,NULL);
INSERT INTO "Users" ("id","name","surname","username","password","email","loginAttempts","oauthProvider","oauthUserId") VALUES (4,'admin','','admin','','admin@example.com',0,'nextbyte','cmeoizowv0000u9b4n6n8nvoh');
COMMIT;
