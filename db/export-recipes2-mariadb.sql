-- MariaDB compatible export from SQLite
-- Generated for recipes-backend

-- SET NAMES utf8mb4;
-- SET FOREIGN_KEY_CHECKS = 0;

-- Drop tables if they exist (in reverse dependency order)
-- DROP TABLE IF EXISTS `UserRefreshTokens`;
-- DROP TABLE IF EXISTS `UserRoles`;
-- DROP TABLE IF EXISTS `RolePermissions`;
-- DROP TABLE IF EXISTS `RecipeTags`;
-- DROP TABLE IF EXISTS `RecipeIngredients`;
-- DROP TABLE IF EXISTS `LoginAttempts`;
-- DROP TABLE IF EXISTS `Users`;
-- DROP TABLE IF EXISTS `Roles`;
-- DROP TABLE IF EXISTS `Permissions`;
-- DROP TABLE IF EXISTS `Tags`;
-- DROP TABLE IF EXISTS `Recipes`;
-- DROP TABLE IF EXISTS `Ingredients`;

-- Create tables
CREATE TABLE IF NOT EXISTS `Ingredients` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `LoginAttempts` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `ip` VARCHAR(45),
    `username` VARCHAR(255),
    `attemptTime` BIGINT,
    `success` TINYINT(1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Permissions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255),
    `code` VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Recipes` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL,
    `description` TEXT NOT NULL,
    `duration` INT NOT NULL DEFAULT 0,
    `portion` INT NOT NULL DEFAULT 0,
    `image` VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `RecipeIngredients` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `recipeId` INT,
    `ingredientId` INT,
    `amount` DECIMAL(10,2) NOT NULL,
    `uom` VARCHAR(50) NOT NULL DEFAULT '',
    CONSTRAINT `FK_RecipeIngredients_Ingredients` FOREIGN KEY (`ingredientId`) REFERENCES `Ingredients` (`id`) ON DELETE CASCADE,
    CONSTRAINT `FK_RecipeIngredients_Recipes` FOREIGN KEY (`recipeId`) REFERENCES `Recipes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Tags` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `RecipeTags` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `recipeId` INT NOT NULL,
    `tagId` INT NOT NULL,
    CONSTRAINT `FK_RecipeTags_Recipes` FOREIGN KEY (`recipeId`) REFERENCES `Recipes` (`id`) ON DELETE CASCADE,
    CONSTRAINT `FK_RecipeTags_Tags` FOREIGN KEY (`tagId`) REFERENCES `Tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Roles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255),
    `code` VARCHAR(50) UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `RolePermissions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `permissionId` INT,
    `roleId` INT,
    CONSTRAINT `FK_RolePermissions_Permissions` FOREIGN KEY (`permissionId`) REFERENCES `Permissions` (`id`) ON DELETE CASCADE,
    CONSTRAINT `FK_RolePermissions_Roles` FOREIGN KEY (`roleId`) REFERENCES `Roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255),
    `surname` VARCHAR(255),
    `username` VARCHAR(255) UNIQUE,
    `password` VARCHAR(255),
    `email` VARCHAR(255) UNIQUE,
    `loginAttempts` INT DEFAULT 0,
    `oauthProvider` VARCHAR(50),
    `oauthUserId` VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `UserRefreshTokens` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `userId` INT NOT NULL,
    `refreshTokenHash` VARCHAR(255) NOT NULL,
    `deviceInfo` VARCHAR(255),
    `createdAt` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `lastUsed` DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `FK_UserRefreshTokens_Users` FOREIGN KEY (`userId`) REFERENCES `Users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `UserRoles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `userId` INT,
    `roleId` INT,
    CONSTRAINT `FK_UserRoles_Users` FOREIGN KEY (`userId`) REFERENCES `Users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `FK_UserRoles_Roles` FOREIGN KEY (`roleId`) REFERENCES `Roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert data

-- Ingredients
INSERT INTO `Ingredients` (`id`, `name`) VALUES
(1, 'Makaroni'),
(2, 'Maltā gaļa'),
(3, 'Sāls'),
(4, 'Pipari'),
(5, 'Tomātu mērce'),
(6, 'Milti'),
(7, 'Sīpoli'),
(8, 'Burkāni'),
(9, 'Ķiploku pārslas'),
(10, 'Karijs'),
(11, 'Kāposti'),
(12, 'Etiķis (9%)'),
(13, 'Cukurs'),
(14, 'Eļļa'),
(15, 'Gurķis'),
(16, 'Ķiploki'),
(17, 'Sinepes (krievu)'),
(18, 'Saldais krējums'),
(37, 'Pilngraudu auzu pārslas'),
(38, 'Kviešu milti'),
(39, 'Tumšā šokolāde'),
(40, 'Brūnais cukurs'),
(41, 'Sviests'),
(43, 'Olas'),
(44, 'Vaniļas pupiņu pasta'),
(45, 'Cepamais pulveris'),
(46, 'Kanēlis'),
(47, 'Āboli'),
(48, 'Vaniļas cukurs'),
(49, 'Mandeļu milti'),
(50, 'Cūkas gaļa'),
(51, 'Citrons'),
(52, 'Malti pipari'),
(53, 'Ūdens'),
(54, 'Majonēze'),
(55, 'Kūpinātas paprikas pulveris'),
(56, 'Ķiploku pulveris'),
(57, 'Sīpolu pulveris'),
(58, 'Tomātu pasta'),
(59, 'Kartupeļi'),
(60, 'Siers'),
(61, 'Paprika'),
(62, 'Kukurūza'),
(63, 'Konservēti tomāti sagriezti'),
(64, 'Pupiņas konservētas'),
(65, 'Tortiljas plāceņi'),
(66, 'Kviešu milti'),
(67, 'Auksts ūdens'),
(68, 'Sinepes'),
(69, 'Manna'),
(70, 'Tomāti'),
(71, 'Baziliks');

-- Roles
INSERT INTO `Roles` (`id`, `name`, `code`) VALUES
(1, 'Admins', 'ADMIN'),
(2, 'User', 'USER');

-- Permissions
INSERT INTO `Permissions` (`id`, `name`, `code`) VALUES
(1, 'Dzēst visu', 'DeleteAll');

-- RolePermissions
INSERT INTO `RolePermissions` (`id`, `permissionId`, `roleId`) VALUES
(1, 1, 1);

-- Tags
INSERT INTO `Tags` (`id`, `name`) VALUES
(1, 'Artūrs'),
(2, 'Gaļas ēdiens'),
(3, 'Makaroni'),
(4, 'Garšīgs'),
(5, 'Salāti'),
(6, 'Marinēšana'),
(7, 'Gurķi'),
(18, 'Cepumi'),
(19, 'Saldie'),
(20, 'Šokolādes'),
(21, 'Laima'),
(22, 'Kūkas'),
(23, 'Jāņi'),
(24, 'Šašļiks'),
(25, 'Mērce'),
(26, 'Dārzeņu ēdiens');

-- Recipes
INSERT INTO `Recipes` (`id`, `name`, `description`, `duration`, `portion`, `image`) VALUES
(1, 'Krēmīgie makaroni ar gaļu', '<p>Uzliek vārīties ūdeni makaroniem (pieber sāli ūdenim pēc vēlmes).</p><p>Paralēli uzliek cepties malto gaļu.<br>Sākt griezt sīpolus, un rīvēt burkānus.</p><p>Gaļai cepjoties, 1x ar sāls dzirnaviņām apkaisu visu malto gaļu, un tāpat ar pipariem.</p><p>Kad ūdens uzvārījies lieku iekšā makaronus.</p><p>Īsi pirms gaļa gatava, vēlreiz to apkaisu ar sāli un pipariem, kad gaļa gatava, pārlieku to atsevišķā traukā.<br>Uz pannas pieleju svaigu eļļu un lieku cepties sīpolus.</p><p>Kad sīpoli sāk kļūt zeltaini, lieku klāt burkānus.</p><p>Kad burkāni gatavi, plānā kārtā uzlieku miltu slāni, un maisu uz pannas esošo masu ar burkāniem un sīpoliem.<br>Cepju, līdz milti ir sajaukušies tas veido tādu mazliet ķepīgu masu.</p><p>Kad makaroni gatavi, nokāšu.<br>Pievienoju sīpolu/burkānu masu, pievienoju sacepto malto gaļu.<br>Pievienoju saldo krējumu un tomātu mērci.<br>Pēc sajutām to visu pārkaisu ar ķiploku pārslām un kariju.</p><p>Iegūto masu maisu līdz tā iegūst krēmīgu tekstūru tomātu mērce ir izmaisījusies.</p><p>Gatavs pasniegšanai.</p>', 60, 6, NULL),
(2, 'Kāpostu burkānu salāti', '<p>Sarīvē vai smalki sagriež kāpostu un burkānus.</p><p>Liek lielā bļodā, pievieno sāli, etiķi, cukuru un eļļu.<br>(Ja vēlas vairāk sķidruma, pievieno arī ūdeni, tik pat cik etiķi).</p><p>Visu kārtīgi sajauc, un liek uz kādu 1h nostāvēties, lai salāti savelkas.</p>', 15, 4, NULL),
(3, 'Gurķi sinepju marinādē', '<ul><li>Gurķus nomizo un sagriež sev vēlamās formās (man patīk kubiņos 1.5cm - 2cm)</li><li>Samizo un sakapā ķiplokus</li><li>Pievieno visas sastāvdaļas un liek ievilkties uz vismaz 12h. (es parasti lieku ledusskapī).<br><br></li><li>Ja ir vēlme tos sagatavot ziemai</li><li>Pildam burkās un liekam burkas vārīties ~20min un mazas uguns, lai neiet pāri marināde.</li><li>Vākojam ciet un voila<br><br>(no 1 porcijas ar 4kg sanāk 10 0.5l burkas ziemai)</li></ul><p>tests</p>', 40, 4, NULL),
(7, 'Mīkstie auzu pārslu un šokolādes cepumi', '<ol><li>1. Mikserbļodā liek sviestu (istabas temperatūrā), cukuru, sāli un vaniļu. Tad puto kādu minūti, pēc tam iekuļ olu un eļļu.</li><li>2. Bļodā iemaisa auzu pārslas, miltus, kanēli, cepamo pulveri. Tad iemaisa sasmalcinātu šokolādi vai šokolādes čipšus.</li><li>3. Pannā, kas izklāta ar cepamo papīru, ar ēdamkaroti liek paliela izmēra piciņas, tās nedaudz saplacina. Tad liek līdz 175<sup>o</sup>C sakarsētā cepeškrāsnī un cep 12-14 min.</li><li>4. Gatavos cepumus izņem no cepeškrāsns un atdzesē pannā 20 min, tad tos noņem.</li></ol>', 40, 4, NULL),
(8, 'Ābolu drupaču kūka', '<p>1. Sviestu saputo ar cukuru, vaniļas cukuru, šķipsniņu sāli un olu.</p><p>2. Miltus samaisa ar cepamo pulveri un mandeļu miltiem. Mandeļu miltu vietā var likt parastoss</p><p>3. Visu sajauc kopā un ar pirkstiem sadrupina.</p><p>4. Lielāko daļu no drupačām izber veidnā un izlīdzina.</p><p>5. Virsū kārto sagrieztus ābolus + cukuru + kanēli.</p><p>6. Virsū uzkaisa atlikušās drupačas.</p><p>7. Cep 180 grādos apmēram 45 min.</p>', 60, 1, 'uploads/image_1743356061390.png'),
(9, 'Tradicionālais cūkas šašļiks', '<ol><li>Gaļu atdala no cīpslām un plēvēm. Sagriež sev tīkamos gabalos, piemēram 4x4 cm.</li><li>Sīpolus sagriež vidēji smalkos gredzenos.</li><li>Sajauc ar gaļu un kārtīgi izspaida, lai sīpoli sāk suloties.</li><li>Ja vēlas, pievieno citrona šķēlītes.</li><li>Etiķi, ūdeni un eļļu sajauc, un pievieno gaļai. (Var jaukt atsevišķa traukā)</li><li>Pievieno sāli pirapus un pārējās garšvienas.</li><li>Ja ir vēlme var vēlreiz izspaidīt gaļu ar garšvienu un sīpolu masu.</li><li>Liek traukā vai spainīti.</li></ol>', 40, 4, NULL),
(10, 'Mājas Big Tasty mērce', '<ul><li>Sajauc visas sastāvdaļas bļodiņā.</li><li>Ieliec mērci ledusskapī uz vismaz 30min.</li></ul><p><br></p><ul><li>Pēc vēlēšanās: pāris pilienu citrona sulas vai ābolu etiķa, lai līdzsvarotu garšu</li><li>var izmantot Dižonas sinepes, ja gribas maigāku garšu</li><li>Sāls un melnie pipari pēc garšas</li><li>Tomātu mērces vietā var lietot kečupu</li><li>Kā majonēzi izmantoju Heinz</li></ul>', 15, 4, 'uploads/image_1752504984053.png'),
(11, 'Kartupeļu biezeņa sacepums ar gaļu', '<p>Apcep sīpolus un papriku, cepjoties pieliek sarīvētus burkānus. Atsevišķi apcep gaļu. Sajauc kopā gaļu ar ceptajiem dārzeņiem, tomātu pastu un kururūzu. Sāla un piparo.&nbsp;</p><p>Kartupeļus izvāra, pieliek sviestu un samīca biezputrā, pieliek sāli un olas.</p><p>Cepamformā liek gatavo gaļas maisījumu, virsū liek kartupeļu masu, pārkaisa ar sieru.</p><p>Cep 180 grādos līdz brūna garoziņa.&nbsp;</p>', 100, 5, NULL),
(12, 'Chili con carne', '<p>1. Sasmalcina vienu vidēji lielu sīpolu un apce, pievieno malto gaļu.</p><p>2. Kad gaļa apcepusies, pievieno konservētus sasmalcinātus tomātus un sautē uz lēnas uguns aptuveni 20 min.</p><p>3. Pievieno sāli un garšvielas pēc savas gaumes.</p><p>4. Pievieno kukurūzu un pupiņas, saldo krējumu un vēl pasautē&nbsp; 5 min.</p><p>5. Beigās pievieno sagrieztu tortilju un visu kārtīgi izmaisa.</p>', 40, 4, NULL),
(13, 'Tomātu pīrāgs franču gaumē', '<p>1. Sviestu izkausē, pievieno ūdeni un miltus. Samīca visu kopā un ieklāj cepešpannā.</p><p>2. Sarīvē sieru, sagriež tomātus.</p><p>3. Mīklu nosmērē ar sinepēm un uzkaisa mannu. Uzklāj tomātu šķēles.</p><p>4. Saputotās olās iemaisa sarīvēto sieru, krējumu, sāli un baziliku. Masu pārlej tomātiem, uzkaisa maltos melnos piparus.</p><p>5. Cep 200 grādos apmēram 40 min.</p>', 60, 5, NULL);

-- RecipeIngredients
INSERT INTO `RecipeIngredients` (`id`, `recipeId`, `ingredientId`, `amount`, `uom`) VALUES
(66, 3, 3, 3.0, 'ēdam'),
(67, 3, 12, 200.0, 'ml'),
(68, 3, 17, 4.0, 'ēdam'),
(69, 3, 13, 200.0, 'ml'),
(70, 3, 15, 4.0, 'kg'),
(71, 3, 14, 100.0, 'ml'),
(72, 3, 4, 1.0, 'tējkarote'),
(73, 3, 16, 4.0, 'ēdam'),
(74, 2, 3, 1.0, 'tēj'),
(75, 2, 12, 4.0, 'ēdam'),
(76, 2, 11, 500.0, 'g'),
(77, 2, 13, 3.0, 'ēdam'),
(78, 2, 14, 4.0, 'ēdam'),
(79, 2, 8, 100.0, 'g'),
(80, 1, 9, 1.0, 'pārkaisa'),
(81, 1, 10, 1.0, 'pārkaisa'),
(82, 1, 3, 2.0, 'pārkaisa'),
(83, 1, 2, 1200.0, 'g'),
(84, 1, 5, 6.0, 'ēdam karotes'),
(85, 1, 6, 1.0, 'pārkaisa'),
(86, 1, 18, 500.0, 'ml'),
(87, 1, 7, 2.0, 'gab'),
(88, 1, 1, 500.0, 'g'),
(89, 1, 4, 2.0, 'pārkaisa'),
(90, 1, 8, 2.0, 'gab'),
(91, 7, 3, 1.0, 'šķipsniņa'),
(93, 7, 13, 80.0, 'g'),
(94, 7, 39, 100.0, 'g'),
(95, 7, 40, 80.0, 'g'),
(96, 7, 41, 60.0, 'g'),
(97, 7, 37, 150.0, 'g'),
(98, 7, 38, 100.0, 'g'),
(99, 7, 43, 1.0, 'gab.'),
(100, 7, 44, 2.0, 'tējk.'),
(101, 7, 45, 0.5, 'tējk.'),
(102, 7, 14, 60.0, 'ml'),
(103, 7, 46, 0.66, 'tējk.'),
(104, 8, 6, 300.0, 'grami'),
(105, 8, 13, 175.0, 'grami'),
(106, 8, 43, 1.0, 'gab.'),
(107, 8, 47, 750.0, 'grami'),
(108, 8, 41, 200.0, 'grami'),
(109, 8, 45, 2.0, 'tējkarotes'),
(110, 8, 48, 1.0, 'tējkarote'),
(111, 8, 3, 1.0, 'šķipsniņa'),
(112, 8, 49, 100.0, 'grami'),
(113, 9, 3, 2.0, 'tēj'),
(114, 9, 14, 50.0, 'g'),
(115, 9, 12, 120.0, 'g'),
(116, 9, 7, 500.0, 'g'),
(117, 9, 13, 4.0, 'ēdam'),
(118, 9, 50, 1000.0, 'g'),
(119, 9, 51, 1.0, 'gabals'),
(120, 9, 52, 1.0, 'tēj.k'),
(121, 9, 53, 70.0, 'g'),
(122, 10, 3, 1.0, 'pēc garšas'),
(123, 10, 52, 1.0, 'pēc garšas'),
(124, 10, 17, 1.0, 'tējk'),
(125, 10, 5, 1.0, 'tējk'),
(126, 10, 13, 0.5, 'tējk'),
(127, 10, 54, 200.0, 'g'),
(128, 10, 56, 0.5, 'tējk'),
(129, 10, 57, 0.5, 'tējk'),
(130, 10, 55, 1.0, 'tējk'),
(131, 11, 2, 1.0, 'kg'),
(132, 11, 41, 100.0, 'grami'),
(133, 11, 43, 2.0, 'gab'),
(134, 11, 52, 1.0, 'pēc garšas'),
(135, 11, 58, 4.0, 'ēdkar.'),
(136, 11, 59, 1.0, 'kg'),
(137, 11, 60, 100.0, 'grami'),
(138, 11, 3, 1.0, 'pēc garšas'),
(139, 11, 7, 1.0, 'gab'),
(140, 11, 8, 1.0, 'gab'),
(141, 11, 61, 1.0, 'gab'),
(142, 11, 62, 1.0, 'mazā bundža'),
(143, 12, 2, 450.0, 'grami'),
(144, 12, 52, 1.0, 'pēc garšas'),
(145, 12, 62, 1.0, 'bundža'),
(146, 12, 63, 1.0, 'mazā bundža'),
(147, 12, 64, 1.0, 'mazā bundža'),
(148, 12, 7, 1.0, 'gab.'),
(149, 12, 18, 1.0, '200 ml'),
(150, 12, 3, 1.0, 'pēc garšas'),
(151, 12, 65, 1.0, 'iepak. 8 gab.'),
(152, 13, 38, 0.0, ''),
(153, 13, 3, 1.0, 'pēc garšas'),
(154, 13, 43, 3.0, 'gab.'),
(155, 13, 52, 1.0, 'pēc garšas'),
(156, 13, 41, 125.0, 'grami'),
(157, 13, 60, 100.0, 'grami'),
(158, 13, 67, 0.5, 'dl'),
(159, 13, 68, 2.0, 'ēdkar.'),
(160, 13, 71, 0.5, 'tējk.'),
(161, 13, 18, 200.0, 'ml'),
(162, 13, 69, 1.0, 'ēdkar.'),
(163, 13, 70, 7.0, 'gab.');

-- RecipeTags (converted TEXT to INT for foreign keys)
INSERT INTO `RecipeTags` (`id`, `recipeId`, `tagId`) VALUES
(1, 1, 3),
(2, 1, 4),
(3, 1, 2),
(4, 1, 1),
(5, 2, 5),
(6, 2, 1),
(7, 3, 7),
(8, 3, 6),
(9, 3, 1),
(13, 7, 20),
(14, 7, 18),
(15, 7, 21),
(16, 7, 19),
(17, 8, 22),
(18, 9, 23),
(19, 9, 1),
(20, 9, 6),
(21, 9, 24),
(22, 9, 2),
(24, 10, 1),
(25, 10, 25),
(26, 11, 2),
(27, 12, 2),
(28, 13, 26);

-- Users
INSERT INTO `Users` (`id`, `name`, `surname`, `username`, `password`, `email`, `loginAttempts`, `oauthProvider`, `oauthUserId`) VALUES
(1, 'Arturs', 'Vītoliņš', 'arccuks', '$2b$10$CNxVr8YpN5nHWNyKMCfeq.YATpx1MBf2o3xze5ohfSRR.eaWuI7CG', 'arccuks@gmail.com', 0, NULL, NULL),
(2, 'Laima', 'Vītoliņa', 'laima', '$2b$10$wAuJ0t2ID1600LZVG9xF9OyMSjTAqc2U/HJz7Xr75tQ.bA/yH8Mnm', 'laima.viitolina@gmail.com', 0, NULL, NULL),
(3, 'Sarmīte', 'Freidenfelde', 'sarmf', '$2b$10$8lCCMmgVWtV.z/ETBnPIGu3yU6ArRbki.bNmdv4u.uNkwMI1napQa', 'sarmf@inbox.lv', 0, NULL, NULL),
(4, 'admin', '', 'admin', '', 'admin@example.com', 0, 'nextbyte', 'cmeoizowv0000u9b4n6n8nvoh');

-- UserRoles
INSERT INTO `UserRoles` (`id`, `userId`, `roleId`) VALUES
(1, 1, 1),
(2, 4, 2);

-- UserRefreshTokens
INSERT INTO `UserRefreshTokens` (`id`, `userId`, `refreshTokenHash`, `deviceInfo`, `createdAt`, `lastUsed`) VALUES
(7, 2, '$2b$10$Cmy1nNjeL8UZyePry1E0OeNm6/u8jOFpubQcb3Oxtj3cJwGwgVKRu', 'Android 10', '2025-07-25 12:04:16', '2025-07-25 12:04:16'),
(8, 2, '$2b$10$KQ0cixQg2dT5JcPVVbLQWeCxXJggmEI3I2Vv6hmkbYXcsw6FP26Qi', 'Android 10', '2025-07-25 12:04:16', '2025-07-25 12:04:16'),
(9, 2, '$2b$10$1j0qONLl31QKZner7ZQnG.P8mDZ3.Ps2u6yNJJYjnPVCp5eA4unYq', 'Windows 10', '2025-07-25 19:11:09', '2025-07-25 19:11:45'),
(65, 1, '$2b$10$BU.shO.FvcSry9E2qj9QLOMVtJx7GKXwZv08N/K11xL4aDubfizf.', 'Windows 10', '2025-12-10 21:16:12', '2025-12-10 21:16:12');

-- LoginAttempts (optional - you may want to skip this for a fresh start)
-- Uncomment if you want to import login history
/*
INSERT INTO `LoginAttempts` (`id`, `ip`, `username`, `attemptTime`, `success`) VALUES
(1, '::ffff:127.0.0.1', 'asd', 1749643564768, 0),
... (remaining login attempts)
*/

SET FOREIGN_KEY_CHECKS = 1;
