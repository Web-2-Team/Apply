const bcrypt = require('bcrypt');

async function hashing(password){    
    //비밀번호 혜싱
    const hashed = await bcrypt.hash(password, 13);

    return hashed;
}

async function is_match(input, user_password) {
    const result = await bcrypt.compare(input, user_password);
    
    if(!result){
        return 0; //틀림
    }
    return 1; //맞음
}
module.exports = hashing;