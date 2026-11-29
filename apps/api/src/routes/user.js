const router = require("express").Router();

const { userCreatedAll, userCreatedDetail } = require("../controllers/user/user-created");
const { userApply } = require("../controllers/user/user-apply");

router.get("/created", userCreatedAll)
router.get("/created/:projectId", userCreatedDetail)
router.get("/apply", userApply)

module.exports = router;